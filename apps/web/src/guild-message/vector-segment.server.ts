import { Array, Effect } from "effect";

import type { Grouped } from "./clusters.ts";
import { deleteKeys, vectorKeys, writeFiles } from "./search-files.server.ts";
import { writeSearchHead } from "./search-head.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { saveCentroids } from "./vector-centroids.server.ts";
import type { Keys } from "./vector-embed.server.ts";
import { sealFiles } from "./vector-files.server.ts";
import { vectorLedger } from "./vector-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.vector-segment-server.vector-publisher */
export type VectorPublisher = Readonly<{
  bucket: Readonly<R2Bucket>;
  keys: Keys;
}>;

/** @hime5 web.shared.guild-message.api.vector-segment-server.step */
export type Step = Readonly<{ status: "built" | "partial" }>;

/** @hime5 web.shared.guild-message.api.vector-segment-server.built */
export const BUILT: Step = { status: "built" };
/** @hime5 web.shared.guild-message.api.vector-segment-server.partial */
export const PARTIAL: Step = { status: "partial" };

export const writeSegment = Effect.fnUntraced(function* writeSegment(
  { bucket, keys }: VectorPublisher,
  { segment, through, grouped }: Readonly<{ segment: Segment; through: number; grouped: Grouped }>,
) {
  yield* sealFiles({ keys, segment, through, grouped }).pipe(
    Effect.flatMap((files) => writeFiles({ bucket, files })),
  );
  yield* vectorLedger.markPublished({ segment, through, clusters: grouped.clusters.length });
  yield* saveCentroids({ keys, bucket, segment, through, centroids: grouped.centroids });
  yield* writeSearchHead({ bucket, guildId: keys.guildId });
  yield* deleteKeys({ bucket, keys: vectorKeys({ guildId: keys.guildId, row: segment }) });
  yield* Effect.annotateCurrentSpan({
    segment: segment.name,
    vectors: Array.flatten(grouped.clusters).length,
    clusters: grouped.clusters.length,
  });
});
