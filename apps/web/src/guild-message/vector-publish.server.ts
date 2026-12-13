import { Array, Effect, Option, pipe } from "effect";

import {
  flatGroup,
  groupByCluster,
  nearestCluster,
  samplePositions,
  staysFlat,
  trainCentroids,
} from "./clusters.ts";
import type { InGuild } from "./guild-database.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { blockOf } from "./vector-block.ts";
import type { VectorEntry } from "./vector-block.ts";
import { dropBuild, readBuild, saveBuild, UNASSIGNED } from "./vector-build-ledger.server.ts";
import type { VectorBuildState } from "./vector-build-ledger.server.ts";
import { openEntries } from "./vector-files.server.ts";
import { vectorLedger } from "./vector-ledger.server.ts";
import { BUILT, PARTIAL, writeSegment } from "./vector-segment.server.ts";
import type { Step, VectorPublisher } from "./vector-segment.server.ts";

/** @hime5 web.shared.guild-message.api.vector-publish-server.one-segment */
const ONE_SEGMENT = 1;
/** @hime5 web.shared.guild-message.api.vector-publish-server.assign-batch */
const ASSIGN_BATCH = 2048;
/** @hime5 web.shared.guild-message.api.vector-publish-server.first-position */
const FIRST_POSITION = 0;

/** @hime5 web.shared.guild-message.api.vector-publish-server.outcome */
type Outcome = Readonly<{ status: "idle" | "more" }>;

const entriesAt = (
  keys: VectorPublisher["keys"],
  segment: Segment,
  positions: readonly number[],
): InGuild<readonly VectorEntry[]> =>
  vectorLedger
    .storedVectors(
      pipe(
        positions,
        Array.flatMap((position) => Option.toArray(Array.get(segment.ids, position))),
      ),
    )
    .pipe(Effect.flatMap((stored) => openEntries({ keys, segment, stored })));

const everyPosition = (segment: Segment): readonly number[] =>
  Array.makeBy(segment.ids.length, (position) => position);

const publishFlat = Effect.fn("vectors.publishFlat")(function* publishFlat(
  publisher: VectorPublisher,
  segment: Segment,
) {
  const through = yield* vectorLedger.latestVectorAt;
  const entries = yield* entriesAt(publisher.keys, segment, everyPosition(segment));
  yield* writeSegment(publisher, { segment, through, grouped: flatGroup(entries) });
  return BUILT;
});

const trainSegment = Effect.fn("vectors.train")(function* trainSegment(
  publisher: VectorPublisher,
  segment: Segment,
) {
  const through = yield* vectorLedger.latestVectorAt;
  const sample = yield* entriesAt(publisher.keys, segment, samplePositions(segment.ids.length));
  if (Array.isReadonlyArrayEmpty(sample)) {
    return yield* publishFlat(publisher, segment);
  }
  const centroids = trainCentroids({
    sample: pipe(
      sample,
      Array.map(({ vector }) => vector),
    ),
    vectors: segment.ids.length,
  });
  yield* saveBuild(publisher.keys, segment, {
    through,
    centroids,
    assigned: new Uint16Array(segment.ids.length).fill(UNASSIGNED),
    next: FIRST_POSITION,
  });
  yield* Effect.annotateCurrentSpan({
    segment: segment.name,
    sample: sample.length,
    clusters: centroids.length,
  });
  return PARTIAL;
});

const assignSegment = Effect.fn("vectors.assign")(function* assignSegment(
  publisher: VectorPublisher,
  segment: Segment,
  build: VectorBuildState,
) {
  const upTo = Math.min(segment.ids.length, build.next + ASSIGN_BATCH);
  const positions = Array.makeBy(upTo - build.next, (offset) => build.next + offset);
  const entries = yield* entriesAt(publisher.keys, segment, positions);
  const clusterOf = nearestCluster(blockOf(build.centroids));
  const assigned = Uint16Array.from(build.assigned);
  for (const { ordinal, vector } of entries) {
    assigned.set([clusterOf(vector)], ordinal);
  }
  yield* saveBuild(publisher.keys, segment, { ...build, assigned, next: upTo });
  yield* Effect.annotateCurrentSpan({ segment: segment.name, vectors: entries.length, next: upTo });
  return PARTIAL;
});

const finishSegment = Effect.fn("vectors.finish")(function* finishSegment(
  publisher: VectorPublisher,
  segment: Segment,
  build: VectorBuildState,
) {
  const entries = yield* entriesAt(publisher.keys, segment, everyPosition(segment));
  const nearest = nearestCluster(blockOf(build.centroids));
  const grouped = groupByCluster({
    centroids: build.centroids,
    entries,
    clusterOf: ({ ordinal, vector }) => {
      const cluster = build.assigned[ordinal] ?? UNASSIGNED;
      if (cluster === UNASSIGNED) {
        return nearest(vector);
      }
      return cluster;
    },
  });
  yield* writeSegment(publisher, { segment, through: build.through, grouped });
  yield* dropBuild;
  return BUILT;
});

const stepSegment = (publisher: VectorPublisher, segment: Segment): InGuild<Step> => {
  if (segment.kind === "recent" || staysFlat(segment.ids.length)) {
    return publishFlat(publisher, segment);
  }
  return readBuild(publisher.keys, segment).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => trainSegment(publisher, segment),
        onSome: (build) => {
          if (build.next < segment.ids.length) {
            return assignSegment(publisher, segment, build);
          }
          return finishSegment(publisher, segment, build);
        },
      }),
    ),
  );
};

export const publishVectors = Effect.fn("vectors.publish")(function* publishVectors(
  publisher: VectorPublisher,
) {
  const stale = yield* vectorLedger.staleSegments;
  const next = Array.head(stale);
  if (Option.isNone(next)) {
    yield* dropBuild;
    return { status: "idle" } satisfies Outcome;
  }
  const step = yield* stepSegment(publisher, next.value);
  if (step.status === "partial" || stale.length > ONE_SEGMENT) {
    return { status: "more" } satisfies Outcome;
  }
  return { status: "idle" } satisfies Outcome;
});
