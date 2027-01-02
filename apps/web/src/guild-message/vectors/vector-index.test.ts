import { it } from "@effect/vitest";
import { Array, Effect, Option, pipe } from "effect";
import { describe, expect } from "vite-plus/test";

import { DIMENSIONS, quantize } from "#/ai";
import {
  blockOf,
  decodeBlock,
  encodeBlock,
  entriesOf,
} from "#/guild-message/search-state/index.server.ts";
import type { VectorEntry } from "#/guild-message/search-state/index.server.ts";

import {
  groupByCluster,
  nearestCluster,
  samplePositions,
  staysFlat,
  trainCentroids,
} from "./clusters.ts";
import { nearestRows } from "./nearest.ts";

/** @hime5 web.test.shared.guild-message.lib.vector-index.row-count */
const ROW_COUNT = 3;
/** @hime5 web.test.shared.guild-message.lib.vector-index.group-count */
const GROUP_COUNT = 4;
/** @hime5 web.test.shared.guild-message.lib.vector-index.entries-parameter */
const ENTRIES_PARAMETER = 0;
const countUp = (length: number): readonly number[] => Array.makeBy(length, (index) => index);
/** @hime5 web.test.shared.guild-message.lib.vector-index.rows */
const ROWS = countUp(ROW_COUNT);
/** @hime5 web.test.shared.guild-message.lib.vector-index.groups */
const GROUPS = countUp(GROUP_COUNT);
/** @hime5 web.test.shared.guild-message.lib.vector-index.noise-step */
const NOISE_STEP = 7;
/** @hime5 web.test.shared.guild-message.lib.vector-index.noise-mod */
const NOISE_MOD = 13;
/** @hime5 web.test.shared.guild-message.lib.vector-index.noise-scale */
const NOISE_SCALE = 1000;
/** @hime5 web.test.shared.guild-message.lib.vector-index.unit */
const UNIT = 1;
/** @hime5 web.test.shared.guild-message.lib.vector-index.second-row */
const SECOND_ROW = 1;
/** @hime5 web.test.shared.guild-message.lib.vector-index.query-noise */
const QUERY_NOISE = 9;
/** @hime5 web.test.shared.guild-message.lib.vector-index.ms */
const MS = 1000;
/** @hime5 web.test.shared.guild-message.lib.vector-index.members-per-group */
const MEMBERS_PER_GROUP = 1100;
/** @hime5 web.test.shared.guild-message.lib.vector-index.member-spread */
const MEMBER_SPREAD = 90;
/** @hime5 web.test.shared.guild-message.lib.vector-index.axes-per-group */
const AXES_PER_GROUP = 2;
/** @hime5 web.test.shared.guild-message.lib.vector-index.large-index-timeout */
const LARGE_INDEX_TIMEOUT = 60_000;
/** @hime5 web.test.shared.guild-message.lib.vector-index.flat-edge */
const FLAT_EDGE = 4096;
/** @hime5 web.test.shared.guild-message.lib.vector-index.nothing */
const NOTHING = 0;

const axis = (index: number, noise: number): readonly number[] =>
  Array.makeBy(DIMENSIONS, (dimension) => {
    if (dimension === index) {
      return UNIT;
    }
    return ((dimension * NOISE_STEP + noise) % NOISE_MOD) / NOISE_SCALE;
  });

const entryAt = (index: number): Parameters<typeof blockOf>[typeof ENTRIES_PARAMETER][number] => ({
  ordinal: index * MS,
  channelId: `c${index}`,
  vector: quantize(axis(index, index)),
});

describe("vector blocks", () => {
  it.effect("round-trips ordinals, channels and vectors through bytes", () =>
    Effect.gen(function* roundTrip() {
      const entries: readonly ReturnType<typeof entryAt>[] = pipe(
        ROWS,
        Array.map((index) => entryAt(index)),
      );
      const bytes = yield* encodeBlock(blockOf(entries));
      const decoded = yield* decodeBlock(bytes).pipe(Effect.map(entriesOf));
      const plain = (list: readonly (typeof entries)[number][]): readonly unknown[] =>
        pipe(
          list,
          Array.map(({ ordinal, channelId, vector }) => ({
            ordinal,
            channelId,
            values: [...vector.values],
          })),
        );

      expect(plain(decoded)).toStrictEqual(plain(entries));
    }),
  );

  it("ranks the closest vector first and skips filtered rows", () => {
    const block = blockOf(
      pipe(
        ROWS,
        Array.map((index) => entryAt(index)),
      ),
    );
    const query = quantize(axis(SECOND_ROW, QUERY_NOISE));
    const best = nearestRows({ query, block, keep: () => true, limit: UNIT });
    const filtered = nearestRows({ query, block, keep: (row) => row !== SECOND_ROW, limit: UNIT });

    expect(
      pipe(
        best,
        Array.map(({ row }) => row),
      ),
    ).toStrictEqual([SECOND_ROW]);
    expect(
      pipe(
        filtered,
        Array.map(({ row }) => row),
      ),
    ).not.toContain(SECOND_ROW);
  });
});

const memberVector = (group: number, member: number): ReturnType<typeof quantize> =>
  quantize(
    Array.makeBy(GROUP_COUNT * AXES_PER_GROUP, (dimension) => {
      if (dimension === group * AXES_PER_GROUP) {
        return UNIT;
      }
      if (dimension === group * AXES_PER_GROUP + UNIT) {
        return (member % MEMBER_SPREAD) / (MEMBER_SPREAD * AXES_PER_GROUP);
      }
      return NOTHING;
    }),
  );

const largeIndex: readonly VectorEntry[] = pipe(
  GROUPS,
  Array.flatMap((group) =>
    pipe(
      countUp(MEMBERS_PER_GROUP),
      Array.map((member) => ({
        ordinal: group * MEMBERS_PER_GROUP + member,
        channelId: `g${group}`,
        vector: memberVector(group, member),
      })),
    ),
  ),
);

/** @hime5 web.test.shared.guild-message.lib.vector-index.cluster */
type Cluster = readonly VectorEntry[];

const groupsIn = (cluster: Cluster): number =>
  new Set(
    pipe(
      cluster,
      Array.map(({ channelId }) => channelId),
    ),
  ).size;

const ordinalsIn = (clusters: readonly Cluster[]): readonly number[] =>
  pipe(
    clusters,
    Array.flatten,
    Array.map(({ ordinal }) => ordinal),
  );

const clustered = (entries: readonly VectorEntry[]): ReturnType<typeof groupByCluster> => {
  const centroids = trainCentroids({
    sample: pipe(
      samplePositions(entries.length),
      Array.flatMap((position) => Option.toArray(Array.get(entries, position))),
      Array.map(({ vector }) => vector),
    ),
    vectors: entries.length,
  });
  const clusterOf = nearestCluster(blockOf(centroids));
  return groupByCluster({ centroids, entries, clusterOf: ({ vector }) => clusterOf(vector) });
};

describe("clusters", () => {
  it(
    "splits a large index into about square-root clusters that each stay inside one group",
    () => {
      const { centroids, clusters } = clustered(largeIndex);
      const expected = Math.round(Math.sqrt(largeIndex.length));
      const ordinals = ordinalsIn(clusters);

      expect(clusters).toHaveLength(expected);
      expect(
        pipe(
          centroids,
          Option.map((list) => list.length),
        ),
      ).toStrictEqual(Option.some(expected));
      expect(
        pipe(
          clusters,
          Array.filter((cluster) => groupsIn(cluster) > UNIT),
        ),
      ).toStrictEqual([]);
      expect(ordinals).toHaveLength(largeIndex.length);
      expect(new Set(ordinals).size).toBe(largeIndex.length);
    },
    LARGE_INDEX_TIMEOUT,
  );

  it("keeps an index of up to 4096 vectors flat", () => {
    expect(staysFlat(FLAT_EDGE)).toBe(true);
    expect(staysFlat(FLAT_EDGE + UNIT)).toBe(false);
  });
});
