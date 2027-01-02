import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option, Order, pipe } from "effect";

import { inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase, InGuild } from "#/guild-message/guild-database.server.ts";

import { voiceSession } from "./voice-session.schema.ts";
import type {
  StoredVoiceSession,
  VoiceChangeWrite,
  VoiceLookup,
  VoicePage,
  VoiceSnapshotWrite,
} from "./voice-types.ts";

/** @hime5 web.shared.guild-message.api.voice-ledger-server.voice-ledger */
export type VoiceLedger = Readonly<{
  change: (changes: readonly VoiceChangeWrite[], erased: readonly string[]) => InGuild<void>;
  snapshot: (snapshot: VoiceSnapshotWrite, erased: readonly string[]) => InGuild<void>;
  read: (
    lookup: VoiceLookup,
    erased: readonly string[],
  ) => Effect.Effect<VoicePage, never, GuildDatabase>;
  forget: (userId: string) => InGuild<void>;
}>;

/** @hime5 web.shared.guild-message.api.voice-ledger-server.open-session */
type OpenSession = Readonly<{ id: number; userId: string; channelId: string }>;

/** @hime5 web.shared.guild-message.api.voice-ledger-server.open-columns */
const OPEN_COLUMNS = {
  id: voiceSession.id,
  userId: voiceSession.userId,
  channelId: voiceSession.channelId,
};

const openOf = (
  userId: string,
): Effect.Effect<Option.Option<OpenSession>, never, GuildDatabase> => {
  const stillIn = and(eq(voiceSession.userId, userId), isNull(voiceSession.leftAt));
  return guildQuery((db) => db.select(OPEN_COLUMNS).from(voiceSession).where(stillIn).get()).pipe(
    Effect.map(Option.fromUndefinedOr),
  );
};

/** @hime5 web.shared.guild-message.api.voice-ledger-server.seat */
type Seat = Readonly<{ userId: string; channelId: string }>;

const seatKeyOf = ({ userId, channelId }: Seat): string => `${userId}/${channelId}`;

const closeOf = (id: number, left: StoredVoiceSession["joined"]): InGuild<void> =>
  guildQuery((db) =>
    db
      .update(voiceSession)
      .set({ leftAt: left.at, leavePrecision: left.precision })
      .where(eq(voiceSession.id, id)),
  );

const openAt = ({ userId, channelId }: Seat, joined: StoredVoiceSession["joined"]): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(voiceSession)
      .values({ userId, channelId, joinedAt: joined.at, joinPrecision: joined.precision }),
  );

const changeOf = ({ userId, channelId, at }: VoiceChangeWrite): InGuild<void> =>
  openOf(userId).pipe(
    Effect.flatMap((open) => {
      const stays = Option.exists(open, (session) => session.channelId === channelId);
      if (stays) {
        return Effect.void;
      }
      const exact = { at, precision: "exact" } as const;
      const leaving = Option.toArray(open);
      const joining = Option.fromNullOr(channelId).pipe(Option.toArray);
      const closed = Effect.forEach(leaving, (session) => closeOf(session.id, exact), {
        concurrency: 1,
        discard: true,
      });
      const opened = Effect.forEach(
        joining,
        (joined) => openAt({ userId, channelId: joined }, exact),
        { concurrency: 1, discard: true },
      );
      return closed.pipe(Effect.andThen(opened));
    }),
  );

const snapshotRows = (
  { at, present }: VoiceSnapshotWrite,
  erased: readonly string[],
  open: readonly OpenSession[],
): InGuild<void> => {
  const seen = { at, precision: "noLaterThan" } as const;
  const presentKeys = new Set(pipe(present, Array.map(seatKeyOf)));
  const openKeys = new Set(pipe(open, Array.map(seatKeyOf)));
  const gone = pipe(
    open,
    Array.filter((session) => !presentKeys.has(seatKeyOf(session))),
  );
  const arrived = pipe(
    present,
    Array.filter((seat) => !openKeys.has(seatKeyOf(seat)) && !erased.includes(seat.userId)),
  );
  return Effect.forEach(gone, (session) => closeOf(session.id, seen), {
    concurrency: 1,
    discard: true,
  }).pipe(
    Effect.andThen(
      Effect.forEach(arrived, (seat) => openAt(seat, seen), { concurrency: 1, discard: true }),
    ),
  );
};

const snapshotOf = (snapshot: VoiceSnapshotWrite, erased: readonly string[]): InGuild<void> =>
  guildQuery((db) =>
    db.select(OPEN_COLUMNS).from(voiceSession).where(isNull(voiceSession.leftAt)),
  ).pipe(Effect.flatMap((open) => snapshotRows(snapshot, erased, open)));

type SessionRow = Readonly<typeof voiceSession.$inferSelect>;

const sessionOf = ({
  userId,
  channelId,
  joinedAt,
  joinPrecision,
  leftAt,
  leavePrecision,
}: SessionRow): StoredVoiceSession => {
  const left = Option.all([Option.fromNullOr(leftAt), Option.fromNullOr(leavePrecision)]);
  return {
    userId,
    channelId,
    joined: { at: joinedAt, precision: joinPrecision },
    left: pipe(
      left,
      Option.map(([at, precision]) => ({ at, precision })),
      Option.getOrNull,
    ),
  };
};

const timeFilterOf = ({ since, until }: VoiceLookup): readonly SQL[] => {
  const before = Option.map(Option.fromNullOr(until), (at) => lte(voiceSession.joinedAt, at));
  const after = Option.flatMap(Option.fromNullOr(since), (at) =>
    Option.fromUndefinedOr(or(isNull(voiceSession.leftAt), gte(voiceSession.leftAt, at))),
  );
  return [...Option.toArray(before), ...Option.toArray(after)];
};

const rowsOf = (
  lookup: VoiceLookup,
): Effect.Effect<readonly SessionRow[], never, GuildDatabase> => {
  const timed = timeFilterOf(lookup);
  const query = (
    extra: readonly SQL[],
  ): Effect.Effect<readonly SessionRow[], never, GuildDatabase> =>
    guildQuery((db) =>
      db
        .select()
        .from(voiceSession)
        .where(and(...timed, ...extra)),
    );
  return Option.match(Option.fromNullOr(lookup.userIds), {
    onNone: () => query([]),
    onSome: (ids) => inChunks(ids, (chunk) => query([inArray(voiceSession.userId, [...chunk])])),
  });
};

const newestFirst = Order.combine(
  Order.flip(Order.mapInput(Order.Number, ({ joinedAt }: SessionRow) => joinedAt)),
  Order.flip(Order.mapInput(Order.Number, ({ id }: SessionRow) => id)),
);

const pageOf = (
  lookup: VoiceLookup,
  erased: readonly string[],
  rows: readonly SessionRow[],
): VoicePage => {
  const visible = new Set(lookup.channelIds);
  const matched = pipe(
    rows,
    Array.filter(({ channelId, userId }) => visible.has(channelId) && !erased.includes(userId)),
  );
  const sorted = Array.sort(matched, newestFirst);
  return {
    total: sorted.length,
    sessions: pipe(sorted.slice(lookup.offset, lookup.offset + lookup.limit), Array.map(sessionOf)),
  };
};

export const voiceLedger: VoiceLedger = {
  change: (changes, erased) =>
    Effect.forEach(
      pipe(
        changes,
        Array.filter((change) => !erased.includes(change.userId)),
      ),
      changeOf,
      { concurrency: 1, discard: true },
    ),
  snapshot: snapshotOf,
  read: (lookup, erased) => rowsOf(lookup).pipe(Effect.map((rows) => pageOf(lookup, erased, rows))),
  forget: (userId) =>
    guildQuery((db) => db.delete(voiceSession).where(eq(voiceSession.userId, userId))),
};
