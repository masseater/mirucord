import { run } from "@r_masseater/workers-otel/workers-tracing/effect";
import { runInDurableObject } from "cloudflare:test";
import { Array, DateTime, Effect, Option, pipe, Schema } from "effect";

import { DIMENSIONS, encodeVector, quantize } from "#/ai";
import { sealBytes } from "#/crypto/index.server";
import { runTraced } from "#/observability/index.server";

import { guildKeys } from "./scenario.test.support.ts";
import { BATCH, WORD, messageAt } from "./search-publish.test.support.ts";
import { guildStore } from "./store-stub.server.ts";
import { vectorContext } from "./vector-embed.server.ts";

/** @hime5 web.test.shared.guild-message.api.vector-publish-support.topics */
const TOPICS = 64;
/** @hime5 web.test.shared.guild-message.api.vector-publish-support.noise */
const NOISE = 0.01;
/** @hime5 web.test.shared.guild-message.api.vector-publish-support.full */
const FULL = 1;

const topicVector = (index: number): readonly number[] =>
  Array.makeBy(DIMENSIONS, (dimension) => {
    if (dimension === index % TOPICS) {
      return FULL;
    }
    return ((dimension * index) % TOPICS) * NOISE;
  });

const decodeTexts = Schema.decodeUnknownEffect(
  Schema.Struct({ text: Schema.Array(Schema.String) }),
);

export const answerEmbedding = (inputs: unknown): Promise<Record<string, unknown>> =>
  run(
    decodeTexts(inputs).pipe(
      Effect.map(({ text }) => ({
        shape: [text.length, DIMENSIONS],
        data: Array.makeBy(text.length, topicVector),
      })),
    ),
  );

const idsOf = (rows: number): readonly string[] =>
  Array.makeBy(rows, (index) => messageAt({ index, tokens: [WORD] }).row.id);

const writeRows = (guildId: string, rows: number): Effect.Effect<void> =>
  Effect.forEach(
    Array.chunksOf(
      Array.makeBy(rows, (index) => messageAt({ index, tokens: [WORD] })),
      BATCH,
    ),
    (batch) => Effect.promise(() => guildStore(guildId).write(batch, "overwrite")),
    { concurrency: 1, discard: true },
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-support.sealed-vector */
type SealedVector = Readonly<{ id: string; vector: Uint8Array }>;

const sealedVector =
  (guildId: string, key: CryptoKey) =>
  (id: string, index: number): Effect.Effect<SealedVector> =>
    sealBytes({
      bytes: encodeVector(pipe(index, topicVector, quantize)),
      key,
      context: vectorContext({ guildId, messageId: id }),
    }).pipe(Effect.map((vector) => ({ id, vector })));

const sealedVectors = (guildId: string, rows: number): Effect.Effect<readonly SealedVector[]> =>
  Effect.promise(() => runTraced(guildKeys(guildId))).pipe(
    Effect.flatMap(({ key }) =>
      Effect.forEach(idsOf(rows), sealedVector(guildId, key), { concurrency: 1 }),
    ),
  );

const storeVectors = (guildId: string, vectors: readonly SealedVector[]): Effect.Effect<void> =>
  DateTime.now.pipe(
    Effect.map(DateTime.toEpochMillis),
    Effect.flatMap((now) =>
      Effect.promise(() =>
        runInDurableObject(guildStore(guildId), (_store, state) => {
          for (const { id, vector } of vectors) {
            state.storage.sql.exec(
              "UPDATE message SET vector = ?, vectorAt = ? WHERE id = ?",
              vector,
              now,
              id,
            );
          }
        }),
      ),
    ),
  );

export const seedEmbeddedSegment = (guildId: string, rows: number): Effect.Effect<void> =>
  writeRows(guildId, rows).pipe(
    Effect.andThen(Effect.promise(() => guildStore(guildId).publish())),
    Effect.andThen(sealedVectors(guildId, rows)),
    Effect.flatMap((vectors) => storeVectors(guildId, vectors)),
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-support.progress */
export type Progress = Readonly<{
  next: Option.Option<number>;
  sealedClusters: Option.Option<number>;
  sealed: number;
}>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-support.no-rows */
const NO_ROWS = 0;

/** @hime5 web.test.shared.guild-message.api.vector-publish-support.sealed-row */
type SealedRow = Readonly<{ clusters: number | null; sealed: number }>;

const progressIn = (storage: DurableObjectStorage): Progress => {
  const build = Array.head(
    storage.sql.exec<{ next: number }>("SELECT next FROM vector_build").toArray(),
  );
  const sealed = Array.head(
    storage.sql
      .exec<SealedRow>(
        "SELECT vectorClusters AS clusters, json_array_length(ids) AS sealed FROM search_segment WHERE kind = 'sealed'",
      )
      .toArray(),
  );
  return {
    next: pipe(
      build,
      Option.map(({ next }) => next),
    ),
    sealedClusters: pipe(
      sealed,
      Option.flatMap(({ clusters }) => Option.fromNullOr(clusters)),
    ),
    sealed: Option.match(sealed, { onNone: () => NO_ROWS, onSome: ({ sealed: rows }) => rows }),
  };
};

export const progressOf = (guildId: string): Effect.Effect<Progress> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(guildId), (_store, state) => progressIn(state.storage)),
  );

export const nextsOf = (steps: readonly Progress[]): readonly number[] =>
  pipe(
    steps,
    Array.flatMap(({ next }) => Option.toArray(next)),
  );
