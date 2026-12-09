import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Effect, Option } from "effect";

import { deleteKeys, vectorKeys, writeFiles } from "#/shared/guild-message/api/search-files.server";
import { writeSearchHead } from "#/shared/guild-message/api/search-head.server";
import type { Segment } from "#/shared/guild-message/api/search-ledger.server";
import { saveCentroids } from "#/shared/guild-message/api/vector-centroids.server";
import type { Keys } from "#/shared/guild-message/api/vector-embed.server";
import { openEntries, sealFiles } from "#/shared/guild-message/api/vector-files.server";
import { vectorLedger } from "#/shared/guild-message/api/vector-ledger.server";
import { groupEntries } from "#/shared/guild-message/lib/clusters";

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
