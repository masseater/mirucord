import { and, inArray, isNull } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { BOUND_LIMIT } from "#/guild-message/guild-message.schema.ts";

import { guildMember } from "./guild-member.schema.ts";
import type { MemberLookup, MemberWrite, StoredMember } from "./member-types.ts";

/** @hime5 web.shared.guild-message.api.member-ledger-server.still-here */
const STILL_HERE = Option.getOrNull(Option.none<number>());

/** @hime5 web.shared.guild-message.api.member-ledger-server.member-ledger */
export type MemberLedger = Readonly<{
  write: (
    request: MemberWrite,
    erased: readonly string[],
  ) => Effect.Effect<void, never, GuildDatabase>;
  depart: (userIds: readonly string[], now: number) => Effect.Effect<void, never, GuildDatabase>;
  read: (
    lookup: MemberLookup,
    erased: readonly string[],
  ) => Effect.Effect<readonly StoredMember[], never, GuildDatabase>;
  forget: (userId: string) => Effect.Effect<void, never, GuildDatabase>;
}>;

const presentIds: Effect.Effect<readonly string[], never, GuildDatabase> = guildQuery((db) =>
  db.select({ userId: guildMember.userId }).from(guildMember).where(isNull(guildMember.leftAt)),
).pipe(Effect.map(Array.map(({ userId }) => userId)));

const departOf = (
  userIds: readonly string[],
  now: number,
): Effect.Effect<void, never, GuildDatabase> =>
  Effect.forEach(
    Array.chunksOf(userIds, BOUND_LIMIT),
    (chunk) =>
      guildQuery((db) =>
        db
          .update(guildMember)
          .set({ leftAt: now, updatedAt: now })
          .where(and(inArray(guildMember.userId, [...chunk]), isNull(guildMember.leftAt))),
      ),
    { concurrency: 1, discard: true },
  );

const departUnlisted = (
  members: MemberWrite["members"],
  now: number,
): Effect.Effect<void, never, GuildDatabase> => {
  const listed = new Set(
    pipe(
      members,
      Array.map(({ userId }) => userId),
    ),
  );
  return presentIds.pipe(
    Effect.flatMap((present) =>
      departOf(
        pipe(
          present,
          Array.filter((userId) => !listed.has(userId)),
        ),
        now,
      ),
    ),
  );
};

const writeOf = (
  { members, now, coverage }: MemberWrite,
  erased: readonly string[],
): Effect.Effect<void, never, GuildDatabase> => {
  const kept = pipe(
    members,
    Array.filter(({ userId }) => !erased.includes(userId)),
  );
  const written = Effect.forEach(
    kept,
    ({ joinedAt, ...member }) => {
      const row = { ...member, leftAt: STILL_HERE, updatedAt: now };
      const joined = Option.match(Option.fromNullOr(joinedAt), {
        onNone: () => ({}),
        onSome: (at) => ({ joinedAt: at }),
      });
      return guildQuery((db) =>
        db
          .insert(guildMember)
          .values({ ...row, joinedAt })
          .onConflictDoUpdate({ target: guildMember.userId, set: { ...row, ...joined } }),
      );
    },
    { concurrency: 1, discard: true },
  );
  if (coverage === "complete") {
    return written.pipe(Effect.andThen(departUnlisted(members, now)));
  }
  return written;
};

/** @hime5 web.shared.guild-message.api.member-ledger-server.member-columns */
const MEMBER_COLUMNS = {
  userId: guildMember.userId,
  sealed: guildMember.sealed,
  roles: guildMember.roles,
  bot: guildMember.bot,
  joinedAt: guildMember.joinedAt,
  leftAt: guildMember.leftAt,
};

const rowsOf = (
  userIds: readonly string[] | null,
): Effect.Effect<readonly StoredMember[], never, GuildDatabase> =>
  Option.match(Option.fromNullOr(userIds), {
    onNone: () => guildQuery((db) => db.select(MEMBER_COLUMNS).from(guildMember)),
    onSome: (ids) =>
      inChunks(ids, (chunk) =>
        guildQuery((db) =>
          db
            .select(MEMBER_COLUMNS)
            .from(guildMember)
            .where(inArray(guildMember.userId, [...chunk])),
        ),
      ),
  });

const readOf = (
  { userIds, includeLeft }: MemberLookup,
  erased: readonly string[],
): Effect.Effect<readonly StoredMember[], never, GuildDatabase> =>
  rowsOf(userIds).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.filter(({ userId }) => !erased.includes(userId)),
        Array.filter(({ leftAt }) => includeLeft || Option.isNone(Option.fromNullOr(leftAt))),
      ),
    ),
  );

export const memberLedger: MemberLedger = {
  write: writeOf,
  depart: departOf,
  read: readOf,
  forget: (userId) =>
    guildQuery((db) => db.delete(guildMember).where(inArray(guildMember.userId, [userId]))),
};
