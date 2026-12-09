import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Effect, Option } from "effect";

import { groupEntries } from "./clusters.ts";
import { deleteKeys, vectorKeys, writeFiles } from "./search-files.server.ts";
import { writeSearchHead } from "./search-head.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { saveCentroids } from "./vector-centroids.server.ts";
import type { Keys } from "./vector-embed.server.ts";
import { openEntries, sealFiles } from "./vector-files.server.ts";
import { vectorLedger } from "./vector-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.vector-publish-server.one-segment */
const ONE_SEGMENT = 1;

/** @hime5 web.shared.guild-message.api.vector-publish-server.vector-publisher */
export type VectorPublisher = Readonly<{
  db: DrizzleSqliteDODatabase;
  bucket: Readonly<R2Bucket>;
  keys: Keys;
}>;

/** @hime5 web.shared.guild-message.api.vector-publish-server.outcome */
type Outcome = Readonly<{ status: "idle" | "more" }>;

const rebuildSegment = Effect.fn("vectors.rebuildSegment")(function* rebuildSegment(
  { db, bucket, keys }: VectorPublisher,
  segment: Segment,
) {
  const ledger = vectorLedger(db);
  const through = ledger.latestVectorAt();
  const entries = yield* openEntries({
    keys,
    segment,
    stored: ledger.storedVectors(segment.ids),
  });
  const grouped = groupEntries({ flat: segment.kind === "recent", entries });
  yield* sealFiles({ keys, segment, through, grouped }).pipe(
    Effect.flatMap((files) => writeFiles({ bucket, files })),
  );
  ledger.markPublished({ segment, through, clusters: grouped.clusters.length });
  yield* saveCentroids({ db, keys, bucket, segment, through, centroids: grouped.centroids });
  yield* writeSearchHead({ db, bucket, guildId: keys.guildId });
  yield* deleteKeys({ bucket, keys: vectorKeys({ guildId: keys.guildId, row: segment }) });
  yield* Effect.annotateCurrentSpan({
    segment: segment.name,
    vectors: entries.length,
    clusters: grouped.clusters.length,
  });
});

export const publishVectors = Effect.fn("vectors.publish")(function* publishVectors(
  publisher: VectorPublisher,
) {
  const stale = vectorLedger(publisher.db).staleSegments();
  const next = Array.head(stale);
  if (Option.isNone(next)) {
    return { status: "idle" } satisfies Outcome;
  }
  yield* rebuildSegment(publisher, next.value);
  if (stale.length > ONE_SEGMENT) {
    return { status: "more" } satisfies Outcome;
  }
  return { status: "idle" } satisfies Outcome;
});
