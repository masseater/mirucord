import { Array, Effect, Option, pipe, Record } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { vectorsOfRow, writeHead } from "#/guild-message/search-files/index.server.ts";
import type {
  ArchiveEntry,
  SearchHead,
  SegmentEntry,
} from "#/guild-message/search-files/index.server.ts";

import { liveArchive } from "./search-archive-ledger.server.ts";
import type { Archive } from "./search-archive-ledger.server.ts";
import { searchChannels } from "./search-channels.server.ts";
import { searchLedger } from "./search-ledger.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { searchInvalid } from "./search-segment.schema.ts";
import { centroidStamp } from "./vector-centroids.server.ts";

const entryOf = (segment: Segment, isArchived: (name: string) => boolean): SegmentEntry => ({
  name: segment.name,
  kind: segment.kind,
  from: segment.fromCreatedAt,
  archived: isArchived(segment.name),
  count: segment.count,
  shards: segment.shards,
  ...Option.match(vectorsOfRow(segment), {
    onNone: () => ({}),
    onSome: (vectors) => ({ vectors }),
  }),
});

/** @hime5 web.shared.guild-message.api.search-head-server.invalid-row */
type InvalidRow = Readonly<{ segment: string; ordinal: number }>;

const ordinalsBySegment = (rows: readonly InvalidRow[]): SearchHead["invalid"] => {
  const grouped = new Map<string, number[]>();
  for (const { segment, ordinal } of rows) {
    grouped.set(segment, [...(grouped.get(segment) ?? []), ordinal]);
  }
  return Record.fromEntries(grouped);
};

const archiveOf = (
  live: Option.Option<Archive>,
  isLive: (name: string) => boolean,
): Option.Option<ArchiveEntry> =>
  live.pipe(
    Option.map((archive) => ({
      name: archive.name,
      shards: archive.shards,
      pieces: pipe(
        archive.pieces,
        Array.filter(({ name }) => isLive(name)),
        Array.map(({ name, offset }) => ({ name, offset })),
      ),
    })),
  );

/** @hime5 web.shared.guild-message.api.search-head-server.head-rows */
type HeadRows = Readonly<{
  segments: readonly Segment[];
  live: Option.Option<Archive>;
  channels: readonly string[];
  invalid: readonly InvalidRow[];
  centroids: Option.Option<number>;
}>;

const headFrom = ({
  segments,
  live: liveRow,
  channels,
  invalid,
  centroids: stamp,
}: HeadRows): SearchHead => {
  const live = new Set(
    pipe(
      segments,
      Array.map(({ name }) => name),
    ),
  );
  const archive = archiveOf(liveRow, (name) => live.has(name));
  const archived = new Set(
    Option.match(archive, {
      onNone: () => [],
      onSome: ({ pieces }) =>
        pipe(
          pieces,
          Array.map(({ name }) => name),
        ),
    }),
  );
  return {
    segments: pipe(
      segments,
      Array.map((segment) => entryOf(segment, (name) => archived.has(name))),
    ),
    channels,
    invalid: ordinalsBySegment(invalid),
    ...Option.match(archive, { onNone: () => ({}), onSome: (found) => ({ archive: found }) }),
    ...Option.match(stamp, {
      onNone: () => ({}),
      onSome: (centroids) => ({ centroids }),
    }),
  };
};

const headOf: Effect.Effect<SearchHead, never, GuildDatabase> = Effect.all(
  {
    segments: searchLedger.segments,
    live: liveArchive,
    channels: searchChannels.list,
    invalid: guildQuery((db) => db.select().from(searchInvalid)),
    centroids: centroidStamp,
  },
  { concurrency: 1 },
).pipe(Effect.map(headFrom));

/** @hime5 web.shared.guild-message.api.search-head-server.head-target */
export type HeadTarget = Readonly<{
  bucket: Readonly<R2Bucket>;
  guildId: string;
}>;

export const writeSearchHead = ({
  bucket,
  guildId,
}: HeadTarget): Effect.Effect<void, never, GuildDatabase> =>
  headOf.pipe(Effect.flatMap((head) => writeHead({ bucket, guildId, head })));

export const deletedEntry = (segment: Segment): SegmentEntry => entryOf(segment, () => false);
