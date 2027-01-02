import { Array, Effect, Number, Option, pipe, Schema } from "effect";

import { encodeShard, shardCountOf, shardOf } from "./search-shard.ts";
import type { Postings, TokenPostings } from "./search-shard.ts";
import { STAMP_BYTES } from "./stamp-bytes.ts";

/** @hime5 web.shared.guild-message.lib.search-segment.chunk-size */
export const CHUNK_SIZE = 128;
/** @hime5 web.shared.guild-message.lib.search-segment.empty-bytes */
const EMPTY_BYTES = 0;

/** @hime5 web.shared.guild-message.lib.search-segment.header-at */
const HEADER_AT = 0;

/** @hime5 web.shared.guild-message.lib.search-segment.one-shard */
const ONE_SHARD = 1;

/** @hime5 web.shared.guild-message.lib.search-segment.index-row */
export type IndexRow = Readonly<{
  channel: number;
  createdAt: number;
  tokens: readonly number[];
}>;

/** @hime5 web.shared.guild-message.lib.search-segment.sealed-entry-schema */
export const SealedEntrySchema = Schema.Struct({
  id: Schema.String,
  channelId: Schema.String,
  sealed: Schema.String,
  createdAt: Schema.Finite,
  editedAt: Schema.NullOr(Schema.Finite),
});

export type SealedEntry = typeof SealedEntrySchema.Type;

const encodeChunkJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Array(SealedEntrySchema)));

/** @hime5 web.shared.guild-message.lib.search-segment.built-index */
export type BuiltIndex = Readonly<{ count: number; shards: readonly ArrayBuffer[] }>;

export const chunkOf = (ordinal: number): number => Math.floor(ordinal / CHUNK_SIZE);

export const chunkCountOf = (rows: number): number => Math.ceil(rows / CHUNK_SIZE);

/** @hime5 web.shared.guild-message.lib.search-segment.collecting */
interface Collecting {
  ordinals: number[];
  channels: number[];
}

/** @hime5 web.shared.guild-message.lib.search-segment.bucket */
type Bucket = Map<number, Collecting>;

const entriesOf = (bucket: readonly (readonly [number, Postings])[]): readonly TokenPostings[] =>
  pipe(
    bucket,
    Array.map(([token, { ordinals, channels }]) => ({
      token,
      ordinals,
      channels,
    })),
  );

const collect = (
  rows: readonly IndexRow[],
  shards: number,
): readonly (readonly TokenPostings[])[] => {
  const buckets = Array.makeBy(shards, (): Bucket => new Map());
  const add = (token: number, ordinal: number, channel: number): void => {
    for (const bucket of Option.toArray(
      Option.fromUndefinedOr(buckets[shardOf({ token, shards })]),
    )) {
      const found = bucket.getOrInsertComputed(token, () => ({ ordinals: [], channels: [] }));
      found.ordinals.push(ordinal);
      found.channels.push(channel);
    }
  };
  for (const [ordinal, row] of rows.entries()) {
    for (const token of row.tokens) {
      add(token, ordinal, row.channel);
    }
  }
  return pipe(
    buckets,
    Array.map((bucket) => entriesOf(Array.fromIterable(bucket))),
  );
};

const encodeShards = (rows: readonly IndexRow[], shards: number): readonly ArrayBuffer[] =>
  pipe(
    collect(rows, shards),
    Array.map((entries) => encodeShard(entries)),
  );

const postingsOf = (rows: readonly IndexRow[]): number =>
  Number.sumAll(
    pipe(
      rows,
      Array.map(({ tokens }) => tokens.length),
    ),
  );

export const buildIndex = (rows: readonly IndexRow[]): BuiltIndex => ({
  count: rows.length,
  shards: encodeShards(rows, shardCountOf(postingsOf(rows))),
});

export const encodeRecent = (rows: readonly IndexRow[]): ArrayBuffer => {
  const [index] = encodeShards(rows, ONE_SHARD);
  const indexBytes = Option.getOrElse(
    Option.fromUndefinedOr(index),
    () => new ArrayBuffer(EMPTY_BYTES),
  );
  const stampsAt = STAMP_BYTES;
  const indexAt = stampsAt + rows.length * STAMP_BYTES;
  const buffer = new ArrayBuffer(indexAt + indexBytes.byteLength);
  new DataView(buffer).setUint32(HEADER_AT, rows.length, true);
  new Float64Array(buffer, stampsAt, rows.length).set(
    pipe(
      rows,
      Array.map(({ createdAt }) => createdAt),
    ),
  );
  new Uint8Array(buffer, indexAt).set(new Uint8Array(indexBytes));
  return buffer;
};

export const encodeChunk = (entries: readonly SealedEntry[]): Effect.Effect<string> =>
  encodeChunkJson(entries).pipe(Effect.orDie);
