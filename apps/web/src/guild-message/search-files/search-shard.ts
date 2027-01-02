import { Array, Boolean, Number, Option, pipe } from "effect";

import { CHANNEL_BYTES, ORDINAL_BYTES, WORD_BYTES } from "./search-layout.ts";

/** @hime5 web.shared.guild-message.lib.search-shard.start-index */
const START_INDEX = 0;
/** @hime5 web.shared.guild-message.lib.search-shard.index-step */
const INDEX_STEP = 1;
/** @hime5 web.shared.guild-message.lib.search-shard.halves */
const HALVES = 2;
/** @hime5 web.shared.guild-message.lib.search-shard.header-words */
const HEADER_WORDS = 1;
/** @hime5 web.shared.guild-message.lib.search-shard.little-endian */
const LITTLE_ENDIAN = true;
/** @hime5 web.shared.guild-message.lib.search-shard.shard-target-bytes */
const SHARD_TARGET_BYTES = 65_536;
/** @hime5 web.shared.guild-message.lib.search-shard.one-shard */
const ONE_SHARD = 1;
/** @hime5 web.shared.guild-message.lib.search-shard.shard-growth */
const SHARD_GROWTH = 2;
/** @hime5 web.shared.guild-message.lib.search-shard.latest-start */
const LATEST_START = -1;

/** @hime5 web.shared.guild-message.lib.search-shard.postings */
export type Postings = Readonly<{ ordinals: readonly number[]; channels: readonly number[] }>;

/** @hime5 web.shared.guild-message.lib.search-shard.token-postings */
export type TokenPostings = Readonly<{ token: number } & Postings>;

/** @hime5 web.shared.guild-message.lib.search-shard.posting-view */
export type PostingView = Readonly<{ ordinals: Uint32Array; channels: Uint16Array }>;

/** @hime5 web.shared.guild-message.lib.search-shard.shard-layout */
type ShardLayout = Readonly<{
  count: number;
  tokens: Uint32Array;
  offsets: Uint32Array;
  ordinals: Uint32Array;
  channels: Uint16Array;
}>;

/** @hime5 web.shared.guild-message.lib.search-shard.posting-bytes */
const POSTING_BYTES = ORDINAL_BYTES + CHANNEL_BYTES;

export const powerOfTwoAtLeast = (wanted: number): number => {
  let shards = ONE_SHARD;
  while (shards < wanted) {
    shards *= SHARD_GROWTH;
  }
  return shards;
};

export const shardCountOf = (postings: number): number =>
  powerOfTwoAtLeast(Math.ceil((postings * POSTING_BYTES) / SHARD_TARGET_BYTES));

export const shardOf = ({ token, shards }: Readonly<{ token: number; shards: number }>): number =>
  token % shards;

const concatBytes = (parts: readonly Readonly<ArrayBuffer>[]): ArrayBuffer => {
  const joined = new Uint8Array(
    pipe(
      parts,
      Array.map((part) => part.byteLength),
      Number.sumAll,
    ),
  );
  let offset = START_INDEX;
  for (const part of parts) {
    joined.set(new Uint8Array(part), offset);
    offset += part.byteLength;
  }
  return joined.buffer;
};

const startsOf = (sorted: readonly TokenPostings[]): readonly number[] => {
  const starts = [START_INDEX];
  for (const { ordinals } of sorted) {
    starts.push((starts.at(LATEST_START) ?? START_INDEX) + ordinals.length);
  }
  return starts;
};

export const encodeShard = (entries: readonly TokenPostings[]): ArrayBuffer => {
  const sorted = Array.sortWith(entries, ({ token }) => token, Number.Order);
  const header = Uint32Array.from([
    sorted.length,
    ...pipe(
      sorted,
      Array.map(({ token }) => token),
    ),
    ...startsOf(sorted),
  ]);
  const ordinals = Uint32Array.from(
    pipe(
      sorted,
      Array.flatMap((entry) => entry.ordinals),
    ),
  );
  const channels = Uint16Array.from(
    pipe(
      sorted,
      Array.flatMap((entry) => entry.channels),
    ),
  );
  return concatBytes([header.buffer, ordinals.buffer, channels.buffer]);
};

const layoutOf = (shard: Readonly<ArrayBuffer>): ShardLayout => {
  const count = new DataView(shard).getUint32(START_INDEX, LITTLE_ENDIAN);
  const words = HEADER_WORDS + count + count + INDEX_STEP;
  const offsets = new Uint32Array(shard, (HEADER_WORDS + count) * WORD_BYTES, count + INDEX_STEP);
  const total = offsets[count] ?? START_INDEX;
  return {
    count,
    tokens: new Uint32Array(shard, HEADER_WORDS * WORD_BYTES, count),
    offsets,
    ordinals: new Uint32Array(shard, words * WORD_BYTES, total),
    channels: new Uint16Array(shard, words * WORD_BYTES + total * ORDINAL_BYTES, total),
  };
};

const viewAt = (layout: ShardLayout, index: number): PostingView => {
  const from = layout.offsets[index] ?? START_INDEX;
  const upTo = layout.offsets[index + INDEX_STEP] ?? START_INDEX;
  return {
    ordinals: layout.ordinals.subarray(from, upTo),
    channels: layout.channels.subarray(from, upTo),
  };
};

/** @hime5 web.shared.guild-message.lib.search-shard.search */
type Search = Readonly<{ layout: ShardLayout; token: number; low: number; high: number }>;

const findToken = (search: Search): Option.Option<number> => {
  const { layout, token, low, high } = search;
  if (low > high) {
    return Option.none();
  }
  const middle = Math.floor((low + high) / HALVES);
  const found = layout.tokens[middle] ?? START_INDEX;
  if (found === token) {
    return Option.some(middle);
  }
  return Boolean.match(found < token, {
    onTrue: () => findToken({ ...search, low: middle + INDEX_STEP }),
    onFalse: () => findToken({ ...search, high: middle - INDEX_STEP }),
  });
};

const indexOfToken = (layout: ShardLayout, token: number): Option.Option<number> =>
  findToken({ layout, token, low: START_INDEX, high: layout.count - INDEX_STEP });

export const postingsIn = ({
  shard,
  token,
}: Readonly<{ shard: Readonly<ArrayBuffer>; token: number }>): Option.Option<PostingView> => {
  const layout = layoutOf(shard);
  return Option.map(indexOfToken(layout, token), (index) => viewAt(layout, index));
};

export const tokensIn = (
  shard: Readonly<ArrayBuffer>,
): readonly Readonly<{ token: number; view: PostingView }>[] => {
  const layout = layoutOf(shard);
  return Array.makeBy(layout.count, (index) => ({
    token: layout.tokens[index] ?? START_INDEX,
    view: viewAt(layout, index),
  }));
};

/** @hime5 web.shared.guild-message.lib.search-shard.placed */
export type Placed = Readonly<{ offset: number; count: number }>;

type RangeSearch<Piece extends Placed> = Readonly<{
  pieces: readonly Piece[];
  ordinal: number;
  low: number;
  high: number;
}>;

const findRange = <Piece extends Placed>(search: RangeSearch<Piece>): Option.Option<Piece> => {
  const { pieces, ordinal, low, high } = search;
  const middle = Math.floor((low + high) / HALVES);
  return Option.fromUndefinedOr(pieces[middle]).pipe(
    Option.filter(() => low <= high),
    Option.flatMap((piece) => {
      if (ordinal < piece.offset) {
        return findRange({ ...search, high: middle - INDEX_STEP });
      }
      if (ordinal >= piece.offset + piece.count) {
        return findRange({ ...search, low: middle + INDEX_STEP });
      }
      return Option.some(piece);
    }),
  );
};

export const rangeAt = <Piece extends Placed>({
  pieces,
  ordinal,
}: Readonly<{ pieces: readonly Piece[]; ordinal: number }>): Option.Option<Piece> =>
  findRange({ pieces, ordinal, low: START_INDEX, high: pieces.length - INDEX_STEP });
