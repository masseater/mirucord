import { Array, Number, Option, pipe, Record } from "effect";
import { kmeans } from "ml-kmeans";

import { dequantize, quantize } from "#/ai";
import type { Quantized } from "#/ai";
import type { VectorBlock, VectorEntry } from "#/guild-message/search-state/index.server.ts";

import { nearestRows } from "./nearest.ts";

/** @hime5 web.shared.guild-message.lib.clusters.max-iterations */
const MAX_ITERATIONS = 20;
/** @hime5 web.shared.guild-message.lib.clusters.seed */
const SEED = 1;
/** @hime5 web.shared.guild-message.lib.clusters.min-clusters */
const MIN_CLUSTERS = 1;
/** @hime5 web.shared.guild-message.lib.clusters.max-clusters */
const MAX_CLUSTERS = 256;
/** @hime5 web.shared.guild-message.lib.clusters.flat-limit */
const FLAT_LIMIT = 4096;
/** @hime5 web.shared.guild-message.lib.clusters.sample-size */
const SAMPLE_SIZE = 1024;
/** @hime5 web.shared.guild-message.lib.clusters.first-row */
const FIRST_ROW = 0;
/** @hime5 web.shared.guild-message.lib.clusters.nearest */
const NEAREST = 1;

const clusterCountFor = (vectors: number): number => {
  const rootCount = Math.round(Math.sqrt(vectors));
  return Number.clamp(rootCount, { minimum: MIN_CLUSTERS, maximum: MAX_CLUSTERS });
};

export const staysFlat = (vectors: number): boolean => vectors <= FLAT_LIMIT;

export const samplePositions = (positions: number): readonly number[] => {
  const stride = Math.max(NEAREST, Math.floor(positions / SAMPLE_SIZE));
  return pipe(
    Array.makeBy(positions, (position) => position),
    Array.filter((position) => position % stride === FIRST_ROW),
  ).slice(FIRST_ROW, SAMPLE_SIZE);
};

export const trainCentroids = ({
  sample,
  vectors,
}: Readonly<{ sample: readonly Quantized[]; vectors: number }>): readonly VectorEntry[] => {
  const points = pipe(
    sample,
    Array.map((vector) => [...dequantize(vector)]),
  );
  const { centroids } = kmeans(points, Math.min(clusterCountFor(vectors), sample.length), {
    initialization: "kmeans++",
    seed: SEED,
    maxIterations: MAX_ITERATIONS,
  });
  return pipe(
    centroids,
    Array.map((centroid, ordinal) => ({ ordinal, channelId: "", vector: quantize(centroid) })),
  );
};

export const nearestCluster =
  (centroids: VectorBlock): ((vector: Quantized) => number) =>
  (vector: Quantized): number =>
    Array.head(
      nearestRows({ query: vector, block: centroids, keep: () => true, limit: NEAREST }),
    ).pipe(
      Option.map(({ row }) => row),
      Option.getOrElse(() => FIRST_ROW),
    );

/** @hime5 web.shared.guild-message.lib.clusters.grouped */
export type Grouped = Readonly<{
  centroids: Option.Option<readonly VectorEntry[]>;
  clusters: readonly (readonly VectorEntry[])[];
}>;

export const flatGroup = (entries: readonly VectorEntry[]): Grouped => ({
  centroids: Option.none(),
  clusters: [entries],
});

export const groupByCluster = ({
  centroids,
  entries,
  clusterOf,
}: Readonly<{
  centroids: readonly VectorEntry[];
  entries: readonly VectorEntry[];
  clusterOf: (entry: VectorEntry) => number;
}>): Grouped => {
  const byCluster = Array.groupBy(entries, (entry) => String(clusterOf(entry)));
  return {
    centroids: Option.some(centroids),
    clusters: pipe(
      centroids,
      Array.map(({ ordinal }): readonly VectorEntry[] =>
        Option.getOrElse(Record.get(byCluster, String(ordinal)), () => []),
      ),
    ),
  };
};
