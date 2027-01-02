import { and, eq } from "drizzle-orm";
import { Array, Effect, Number, Option, Order, pipe } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { powerOfTwoAtLeast } from "#/guild-message/search-files/index.server.ts";

import { searchArchive } from "./search-archive.schema.ts";
import type { ArchivePiece } from "./search-archive.schema.ts";
import { sealedOf, searchLedger } from "./search-ledger.server.ts";
import type { Segment } from "./search-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.search-archive-ledger-server.archive-after */
const ARCHIVE_AFTER = 2;
/** @hime5 web.shared.guild-message.api.search-archive-ledger-server.first-shard */
const FIRST_SHARD = 0;

export type Archive = typeof searchArchive.$inferSelect;

const archiveIn = (status: Archive["status"]): InGuild<Option.Option<Archive>> =>
  guildQuery((db) =>
    db.select().from(searchArchive).where(eq(searchArchive.status, status)).get(),
  ).pipe(Effect.map(Option.fromUndefinedOr));

export const liveArchive: InGuild<Option.Option<Archive>> = archiveIn("live");

const buildingArchive: InGuild<Option.Option<Archive>> = archiveIn("building");

const byFromDesc = Order.flip(
  Order.mapInput(Number.Order, ({ fromCreatedAt }: Segment) => fromCreatedAt),
);

const fullPieces: InGuild<readonly Segment[]> = searchLedger.segments.pipe(
  Effect.map((segments) =>
    pipe(
      segments,
      sealedOf,
      Array.filter(({ toCreatedAt }) => toCreatedAt !== null),
      (pieces) => Array.sort(pieces, byFromDesc),
    ),
  ),
);

const layoutOf = (pieces: readonly Segment[]): readonly ArchivePiece[] => {
  let offset = FIRST_SHARD;
  return pipe(
    pieces,
    Array.map(({ name, count, shards }) => {
      const placed = { name, offset, count, shards };
      offset += count;
      return placed;
    }),
  );
};

const archivedNames = (live: Option.Option<Archive>): ReadonlySet<string> =>
  new Set(
    Option.match(live, {
      onNone: () => [],
      onSome: ({ pieces }) =>
        pipe(
          pieces,
          Array.map(({ name }) => name),
        ),
    }),
  );

/** @hime5 web.shared.guild-message.api.search-archive-ledger-server.archive-state */
type ArchiveState = Readonly<{
  pieces: readonly Segment[];
  live: Option.Option<Archive>;
  building: Option.Option<Archive>;
}>;

const shouldStart = ({ pieces, live, building }: ArchiveState): boolean => {
  const archived = archivedNames(live);
  return (
    Option.isNone(building) &&
    pipe(
      pieces,
      Array.filter(({ name }) => !archived.has(name)),
    ).length >= ARCHIVE_AFTER
  );
};

const archiveRow = ({ pieces, live }: ArchiveState, now: number): Archive => {
  const layout = layoutOf(pieces);
  const wanted = Number.sumAll(
    pipe(
      layout,
      Array.map(({ shards }) => shards),
    ),
  );
  return {
    name: `archive-${now}`,
    status: "building",
    shards: powerOfTwoAtLeast(wanted),
    count: Number.sumAll(
      pipe(
        layout,
        Array.map(({ count }) => count),
      ),
    ),
    pieces: layout,
    sources: pipe(
      Option.toArray(live),
      Array.map(({ name }) => name),
    ),
    nextShard: FIRST_SHARD,
  };
};

const startArchive = (now: number): InGuild<Option.Option<Archive>> =>
  Effect.all(
    { pieces: fullPieces, live: liveArchive, building: buildingArchive },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap((state) => {
      if (!shouldStart(state)) {
        return Effect.succeedNone;
      }
      const row = archiveRow(state, now);
      return guildQuery((db) => db.insert(searchArchive).values(row)).pipe(
        Effect.as(Option.some(row)),
      );
    }),
  );

const advanceArchive = (name: string, nextShard: number): InGuild<void> =>
  guildQuery((db) =>
    db.update(searchArchive).set({ nextShard }).where(eq(searchArchive.name, name)),
  );

const finishArchive = (name: string): InGuild<Option.Option<Archive>> =>
  liveArchive.pipe(
    Effect.tap(() =>
      Effect.all(
        [
          guildQuery((db) => db.delete(searchArchive).where(eq(searchArchive.status, "live"))),
          guildQuery((db) =>
            db
              .update(searchArchive)
              .set({ status: "live" })
              .where(and(eq(searchArchive.name, name), eq(searchArchive.status, "building"))),
          ),
        ],
        { concurrency: 1, discard: true },
      ),
    ),
  );

/** @hime5 web.shared.guild-message.api.search-archive-ledger-server.archive-ledger */
export type ArchiveLedger = Readonly<{
  live: InGuild<Option.Option<Archive>>;
  building: InGuild<Option.Option<Archive>>;
  start: (now: number) => InGuild<Option.Option<Archive>>;
  advance: (name: string, nextShard: number) => InGuild<void>;
  finish: (name: string) => InGuild<Option.Option<Archive>>;
}>;

export const archiveLedger: ArchiveLedger = {
  live: liveArchive,
  building: buildingArchive,
  start: startArchive,
  advance: advanceArchive,
  finish: finishArchive,
};
