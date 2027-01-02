import { Array, Effect, Number, Option, Order, pipe, Schema } from "effect";

import { SealedEntrySchema } from "./search-segment.ts";
import type { SealedEntry } from "./search-segment.ts";
import type { PostingView } from "./search-shard.ts";
import { STAMP_BYTES } from "./stamp-bytes.ts";

/** @hime5 web.shared.guild-message.lib.search-query.start-index */
const START_INDEX = 0;
/** @hime5 web.shared.guild-message.lib.search-query.index-step */
const INDEX_STEP = 1;
/** @hime5 web.shared.guild-message.lib.search-query.halves */
const HALVES = 2;
/** @hime5 web.shared.guild-message.lib.search-query.little-endian */
const LITTLE_ENDIAN = true;
/** @hime5 web.shared.guild-message.lib.search-query.before-everything */
const BEFORE_EVERYTHING = -1;

const decodeChunkJson = Schema.decodeEffect(Schema.fromJsonString(Schema.Array(SealedEntrySchema)));

export const readChunk = (text: string): Effect.Effect<readonly SealedEntry[]> =>
  decodeChunkJson(text).pipe(Effect.orDie);

/** @hime5 web.shared.guild-message.lib.search-query.recent-file */
export type RecentFile = Readonly<{ createdAt: Float64Array; index: ArrayBuffer }>;

export const decodeRecent = (buffer: Readonly<ArrayBuffer>): RecentFile => {
  const count = new DataView(buffer).getUint32(START_INDEX, LITTLE_ENDIAN);
  const indexAt = STAMP_BYTES + count * STAMP_BYTES;
  return {
    createdAt: new Float64Array(buffer, STAMP_BYTES, count),
    index: buffer.slice(indexAt),
  };
};

/** @hime5 web.shared.guild-message.lib.search-query.filter */
export type Filter = Readonly<{
  allowed: Option.Option<ReadonlySet<number>>;
  skipped: (ordinal: number) => boolean;
}>;

/** @hime5 web.shared.guild-message.lib.search-query.bound */
type Bound = Readonly<{ sorted: Uint32Array; value: number; from: number }>;

const lowerBound = ({ sorted, value, from }: Bound): number => {
  let low = from;
  let high = sorted.length;
  while (low < high) {
    const middle = Math.floor((low + high) / HALVES);
    if ((sorted[middle] ?? START_INDEX) < value) {
      low = middle + INDEX_STEP;
    } else {
      high = middle;
    }
  }
  return low;
};

const intersectSorted = (kept: readonly number[], other: Uint32Array): readonly number[] => {
  const result: number[] = [];
  let at = START_INDEX;
  for (const ordinal of kept) {
    at = lowerBound({ sorted: other, value: ordinal, from: at });
    if (other[at] === ordinal) {
      result.push(ordinal);
    }
  }
  return result;
};

const keeps = (view: PostingView, index: number, { allowed, skipped }: Filter): boolean => {
  const channel = view.channels[index] ?? START_INDEX;
  const visible = Option.match(allowed, {
    onNone: () => true,
    onSome: (set) => set.has(channel),
  });
  return visible && !skipped(view.ordinals[index] ?? START_INDEX);
};

const allowedIn = (view: PostingView, filter: Filter): readonly number[] => {
  const kept: number[] = [];
  for (const [index, ordinal] of view.ordinals.entries()) {
    if (keeps(view, index, filter)) {
      kept.push(ordinal);
    }
  }
  return kept;
};

/** @hime5 web.shared.guild-message.lib.search-query.matching */
export type Matching = Readonly<{ views: readonly PostingView[]; filter: Filter }>;

export const matchPostings = ({ views, filter }: Matching): readonly number[] => {
  const [shortest, ...rest] = Array.sortWith(
    views,
    ({ ordinals }) => ordinals.length,
    Number.Order,
  );
  return Option.match(Option.fromUndefinedOr(shortest), {
    onNone: () => [],
    onSome: (first) => {
      let kept = allowedIn(first, filter);
      for (const other of rest) {
        kept = intersectSorted(kept, other.ordinals);
      }
      return kept;
    },
  });
};

/** @hime5 web.shared.guild-message.lib.search-query.hit */
export type Hit = Readonly<{ segment: string; ordinal: number }>;

/** @hime5 web.shared.guild-message.lib.search-query.sealed-hits */
export type SealedHits = Readonly<{ segment: string; from: number; ordinals: readonly number[] }>;

/** @hime5 web.shared.guild-message.lib.search-query.recent-hits */
export type RecentHits = Readonly<{
  segment: string;
  ordinals: readonly number[];
  createdAt: Float64Array;
}>;

/** @hime5 web.shared.guild-message.lib.search-query.ordering */
export type Ordering = Readonly<{
  recent: Option.Option<RecentHits>;
  sealed: readonly SealedHits[];
  offset: number;
  limit: number;
}>;

const byFromDesc = Order.flip(Order.mapInput(Number.Order, ({ from }: SealedHits) => from));

const recentStamp = (recent: RecentHits, position: number): number =>
  recent.createdAt[recent.ordinals[position] ?? START_INDEX] ?? START_INDEX;

const NO_RECENT: RecentHits = { segment: "", ordinals: [], createdAt: new Float64Array() };

/** @hime5 web.shared.guild-message.lib.search-query.recent-feeder */
type RecentFeeder = (from: number, room: number) => readonly Hit[];

const recentFeeder = (recent: Option.Option<RecentHits>): RecentFeeder => {
  const queue = Option.getOrElse(recent, () => NO_RECENT);
  let position = START_INDEX;
  const hasNext = (from: number): boolean =>
    position < queue.ordinals.length && recentStamp(queue, position) >= from;
  return (from, room) => {
    const fed: Hit[] = [];
    while (fed.length < room && hasNext(from)) {
      fed.push({ segment: queue.segment, ordinal: queue.ordinals[position] ?? START_INDEX });
      position += INDEX_STEP;
    }
    return fed;
  };
};

export const orderedHits = ({ recent, sealed, offset, limit }: Ordering): readonly Hit[] => {
  const take = offset + limit;
  const picked: Hit[] = [];
  const nextRecent = recentFeeder(recent);
  for (const group of Array.sort(sealed, byFromDesc)) {
    picked.push(...nextRecent(group.from, take - picked.length));
    const room = Math.max(take - picked.length, START_INDEX);
    picked.push(
      ...pipe(
        group.ordinals.slice(START_INDEX, room),
        Array.map((ordinal) => ({ segment: group.segment, ordinal })),
      ),
    );
  }
  picked.push(...nextRecent(BEFORE_EVERYTHING, take - picked.length));
  return picked.slice(offset);
};
