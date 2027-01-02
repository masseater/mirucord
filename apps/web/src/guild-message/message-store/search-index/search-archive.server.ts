import { Array, Boolean, Effect, Number, Option, Order, pipe } from "effect";

import type { GuildDatabase, InGuild } from "#/guild-message/guild-database.server.ts";
import {
  archiveKey,
  deleteKeys,
  shardKey,
  writeFiles,
  encodeShard,
  rangeAt,
  tokensIn,
} from "#/guild-message/search-files/index.server.ts";
import type {
  StoredFile,
  PostingView,
  TokenPostings,
} from "#/guild-message/search-files/index.server.ts";
import { archiveLedger } from "#/guild-message/search-state/index.server.ts";
import type { Archive } from "#/guild-message/search-state/index.server.ts";

/** @hime5 web.shared.guild-message.api.search-archive-server.archive-batch */
const ARCHIVE_BATCH = 64;
/** @hime5 web.shared.guild-message.api.search-archive-server.read-concurrency */
const READ_CONCURRENCY = 4;
/** @hime5 web.shared.guild-message.api.search-archive-server.unknown-channel */
const UNKNOWN_CHANNEL = 0;

/** @hime5 web.shared.guild-message.api.search-archive-server.no-ordinals */
const NO_ORDINALS = 0;

/** @hime5 web.shared.guild-message.api.search-archive-server.smallest-ratio */
const SMALLEST_RATIO = 1;

/** @hime5 web.shared.guild-message.api.search-archive-server.shard-step */
const SHARD_STEP = 1;

/** @hime5 web.shared.guild-message.api.search-archive-server.dropped */
const DROPPED = -1;

/** @hime5 web.shared.guild-message.api.search-archive-server.merging */
export type Merging = Readonly<{
  bucket: Readonly<R2Bucket>;
  guildId: string;
  now: number;
  mayStart: boolean;
}>;

/** @hime5 web.shared.guild-message.api.search-archive-server.remap */
type Remap = (ordinal: number) => number;

/** @hime5 web.shared.guild-message.api.search-archive-server.source */
type Source = Readonly<{ key: string; remap: Remap }>;

/** @hime5 web.shared.guild-message.api.search-archive-server.archive-status */
export type ArchiveStatus = "idle" | "more" | "finished";

/** @hime5 web.shared.guild-message.api.search-archive-server.shard-job */
type ShardJob = Readonly<{
  merging: Merging;
  target: Archive;
  old: Option.Option<Archive>;
  shard: number;
}>;

/** @hime5 web.shared.guild-message.api.search-archive-server.feeding */
type Feeding = Readonly<{ from: number; shard: number; shards: number }>;

const shardsFeeding = ({ from, shard, shards }: Feeding): readonly number[] =>
  Array.makeBy(Math.max(from / shards, SMALLEST_RATIO), (index) => (shard % from) + index * shards);

/** @hime5 web.shared.guild-message.api.search-archive-server.feeders */
type Feeders = Feeding & Readonly<{ keyOf: (feeding: number) => string; remap: Remap }>;

const feedingSources = ({ from, shard, shards, keyOf, remap }: Feeders): readonly Source[] =>
  pipe(
    shardsFeeding({ from, shard, shards }),
    Array.map((feeding): Source => ({ key: keyOf(feeding), remap })),
  );

const oldArchiveSources = ({
  merging: { guildId },
  target,
  old,
  shard,
}: ShardJob): readonly Source[] => {
  const placed = new Map(
    pipe(
      target.pieces,
      Array.map((piece) => [piece.name, piece.offset]),
    ),
  );
  return pipe(
    Option.toArray(old),
    Array.flatMap((archive) => {
      const remap: Remap = (ordinal) =>
        rangeAt({ pieces: archive.pieces, ordinal }).pipe(
          Option.flatMap((piece) =>
            Option.fromUndefinedOr(placed.get(piece.name)).pipe(
              Option.map((offset) => offset + ordinal - piece.offset),
            ),
          ),
          Option.getOrElse(() => DROPPED),
        );
      return feedingSources({
        from: archive.shards,
        shard,
        shards: target.shards,
        keyOf: (feeding) => archiveKey({ guildId, archive: archive.name, shard: feeding }),
        remap,
      });
    }),
  );
};

const sourcesFor = (job: ShardJob): readonly Source[] => {
  const {
    merging: { guildId },
    target,
    old,
    shard,
  } = job;
  const inOld = new Set(
    pipe(
      Option.toArray(old),
      Array.flatMap(({ pieces }) =>
        pipe(
          pieces,
          Array.map(({ name }) => name),
        ),
      ),
    ),
  );
  const fromPieces = pipe(
    target.pieces,
    Array.filter(({ name }) => !inOld.has(name)),
    Array.flatMap((piece) =>
      feedingSources({
        from: piece.shards,
        shard,
        shards: target.shards,
        keyOf: (feeding) => shardKey({ guildId, segment: piece.name, shard: feeding }),
        remap: (ordinal) => piece.offset + ordinal,
      }),
    ),
  );
  return [...oldArchiveSources(job), ...fromPieces];
};

/** @hime5 web.shared.guild-message.api.search-archive-server.ordinal-in-channel */
type OrdinalInChannel = Readonly<{ ordinal: number; channel: number }>;

const byOrdinal = Order.mapInput(Number.Order, ({ ordinal }: OrdinalInChannel) => ordinal);

const mergeShard = (
  loaded: readonly Readonly<{ bytes: Option.Option<ArrayBuffer>; remap: Remap }>[],
  { shards, shard }: Readonly<{ shards: number; shard: number }>,
): ArrayBuffer => {
  const collected = new Map<number, OrdinalInChannel[]>();
  const pairsOf = (token: number): OrdinalInChannel[] => collected.get(token) ?? [];
  const addView = (token: number, view: PostingView, remap: Remap): void => {
    const pairs = pairsOf(token);
    for (const [index, ordinal] of view.ordinals.entries()) {
      const mapped = remap(ordinal);
      if (mapped !== DROPPED) {
        pairs.push({ ordinal: mapped, channel: view.channels[index] ?? UNKNOWN_CHANNEL });
      }
    }
    collected.set(token, pairs);
  };
  for (const { bytes, remap } of loaded) {
    for (const { token, view } of Option.match(bytes, { onNone: () => [], onSome: tokensIn })) {
      if (token % shards === shard) {
        addView(token, view, remap);
      }
    }
  }
  const entries: TokenPostings[] = pipe(
    Array.fromIterable(collected),
    Array.map(([token, pairs]) => {
      const sorted = Array.sort(pairs, byOrdinal);
      return {
        token,
        ordinals: pipe(
          sorted,
          Array.map(({ ordinal }) => ordinal),
        ),
        channels: pipe(
          sorted,
          Array.map(({ channel }) => channel),
        ),
      };
    }),
  );
  return encodeShard(
    pipe(
      entries,
      Array.filter(({ ordinals }) => ordinals.length > NO_ORDINALS),
    ),
  );
};

const readSource = (
  bucket: Readonly<R2Bucket>,
  { key, remap }: Source,
): Effect.Effect<Readonly<{ bytes: Option.Option<ArrayBuffer>; remap: Remap }>> =>
  Effect.promise(() => bucket.get(key)).pipe(
    Effect.flatMap((object) =>
      Option.match(Option.fromNullOr(object), {
        onNone: () => Effect.succeedNone,
        onSome: (found) => Effect.promise(() => found.arrayBuffer()).pipe(Effect.asSome),
      }),
    ),
    Effect.map((bytes) => ({ bytes, remap })),
  );

const buildShard = (job: ShardJob): Effect.Effect<StoredFile> =>
  Effect.forEach(sourcesFor(job), (source) => readSource(job.merging.bucket, source), {
    concurrency: READ_CONCURRENCY,
  }).pipe(
    Effect.map((loaded) => ({
      key: archiveKey({ guildId: job.merging.guildId, archive: job.target.name, shard: job.shard }),
      body: mergeShard(loaded, { shards: job.target.shards, shard: job.shard }),
    })),
  );

const oldFiles = ({ guildId }: Merging, archive: Archive): readonly string[] =>
  Array.makeBy(archive.shards, (shard) => archiveKey({ guildId, archive: archive.name, shard }));

const finish = (merging: Merging, target: Archive): InGuild<ArchiveStatus> =>
  archiveLedger.finish(target.name).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed<ArchiveStatus>("finished"),
        onSome: (old) =>
          deleteKeys({ bucket: merging.bucket, keys: oldFiles(merging, old) }).pipe(
            Effect.as<ArchiveStatus>("finished"),
          ),
      }),
    ),
  );

const buildShards = (
  merging: Merging,
  target: Archive,
  upTo: number,
): Effect.Effect<readonly StoredFile[], never, GuildDatabase> =>
  archiveLedger.live.pipe(
    Effect.flatMap((old) =>
      Effect.forEach(
        Array.range(target.nextShard, upTo - SHARD_STEP),
        (shard) => buildShard({ merging, target, old, shard }),
        { concurrency: READ_CONCURRENCY },
      ),
    ),
  );

const continueArchive = (merging: Merging, target: Archive): InGuild<ArchiveStatus> => {
  const upTo = Math.min(target.nextShard + ARCHIVE_BATCH, target.shards);
  return buildShards(merging, target, upTo).pipe(
    Effect.flatMap((files) => writeFiles({ bucket: merging.bucket, files })),
    Effect.andThen(archiveLedger.advance(target.name, upTo)),
    Effect.flatMap(() => {
      if (upTo < target.shards) {
        return Effect.succeed<ArchiveStatus>("more");
      }
      return finish(merging, target);
    }),
    Effect.withSpan("search.archive", {
      attributes: { guildId: merging.guildId, from: target.nextShard, upTo, shards: target.shards },
    }),
  );
};

const targetOf = (merging: Merging): Effect.Effect<Option.Option<Archive>, never, GuildDatabase> =>
  archiveLedger.building.pipe(
    Effect.flatMap(
      Option.match({
        onSome: (building) => Effect.succeedSome(building),
        onNone: () =>
          Boolean.match(merging.mayStart, {
            onTrue: () => archiveLedger.start(merging.now),
            onFalse: () => Effect.succeedNone,
          }),
      }),
    ),
  );

export const archiveStep = (merging: Merging): InGuild<ArchiveStatus> =>
  targetOf(merging).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed<ArchiveStatus>("idle"),
        onSome: (found) => continueArchive(merging, found),
      }),
    ),
  );
