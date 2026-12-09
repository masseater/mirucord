import {
  runWorkersAi,
  WorkersAiError,
} from "@r_masseater/masseater-utils/workers-tracing/workers-ai";
import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, Schedule, Schema, String as Str } from "effect";

import { SERVICE_NAME } from "#/shared/config";

import { settleNeurons, spendNeurons } from "./budget.server.ts";
import type { Priority } from "./budget.server.ts";
import { DIMENSIONS, quantize } from "./vector.ts";
import type { Quantized } from "./vector.ts";

/** @hime5 web.shared.ai.embedding-server.embed-model */
const EMBED_MODEL = "@cf/baai/bge-m3";
/** @hime5 web.shared.ai.embedding-server.neurons-per-million-tokens */
const NEURONS_PER_MILLION_TOKENS = 1075;
/** @hime5 web.shared.ai.embedding-server.million */
const MILLION = 1_000_000;
/** @hime5 web.shared.ai.embedding-server.max-chars */
const MAX_CHARS = 4000;
/** @hime5 web.shared.ai.embedding-server.special-tokens */
const SPECIAL_TOKENS = 2;
/** @hime5 web.shared.ai.embedding-server.clip-start */
const CLIP_START = 0;
/** @hime5 web.shared.ai.embedding-server.retry-times */
const RETRY_TIMES = 4;
/** @hime5 web.shared.ai.embedding-server.retry-base */
const RETRY_BASE = "200 millis";

const taggedError = Schema.TaggedError;

class EmbeddingError extends taggedError<EmbeddingError, { readonly brand: unique symbol }>()(
  "EmbeddingError",
  {
    cause: Schema.Unknown,
  },
) {}

/** @hime5 web.shared.ai.embedding-server.embedded */
export type Embedded =
  | Readonly<{ status: "embedded"; vectors: readonly Quantized[] }>
  | Readonly<{ status: "over-budget" }>;

const isWorkersAiError = Schema.is(WorkersAiError);

const isOutOfCapacity = (cause: unknown): boolean => isWorkersAiError(cause) && cause.outOfCapacity;

const clip = (text: string): string => pipe(text, Str.slice(CLIP_START, MAX_CHARS));

const estimateNeurons = (texts: Array.NonEmptyReadonlyArray<string>): number =>
  (texts.length *
    (Math.max(
      ...pipe(
        texts,
        Array.map((text) => clip(text).length),
      ),
    ) +
      SPECIAL_TOKENS) *
    NEURONS_PER_MILLION_TOKENS) /
  MILLION;

const runModel = (
  texts: Array.NonEmptyReadonlyArray<string>,
): Effect.Effect<readonly (readonly number[])[], EmbeddingError> =>
  runWorkersAi({
    operation: "embeddings",
    model: EMBED_MODEL,
    caller: SERVICE_NAME,
    call: (options) =>
      env.AI.run(
        EMBED_MODEL,
        { text: pipe(texts, Array.map(clip)), truncate_inputs: true },
        options,
      ),
  }).pipe(
    Effect.flatMap((output) =>
      Effect.fromOption(
        Option.some(output).pipe(
          Option.flatMap((value) => {
            if ("data" in value) {
              return Option.fromUndefinedOr(value.data);
            }
            return Option.none();
          }),
          Option.filter(
            (data) =>
              data.length === texts.length &&
              pipe(
                data,
                Array.every((vector) => vector.length === DIMENSIONS),
              ),
          ),
        ),
      ),
    ),
    Effect.mapError((cause) => {
      if (isWorkersAiError(cause)) {
        return EmbeddingError.make({ cause });
      }
      return EmbeddingError.make({ cause: `${EMBED_MODEL} returned no embeddings` });
    }),
    Effect.retry({
      schedule: Schedule.exponential(RETRY_BASE),
      times: RETRY_TIMES,
      while: ({ cause }) => !isOutOfCapacity(cause),
    }),
  );

const embedWithin = Effect.fn("embedTexts")(function* embedWithin(
  priority: Priority,
  texts: Array.NonEmptyReadonlyArray<string>,
) {
  const neurons = estimateNeurons(texts);
  yield* Effect.annotateCurrentSpan({ texts: texts.length, neurons });
  if (!(yield* spendNeurons(priority, neurons))) {
    return { status: "over-budget" } satisfies Embedded;
  }
  const vectors = yield* runModel(texts).pipe(Effect.tapError(() => settleNeurons(-neurons)));
  return {
    status: "embedded",
    vectors: pipe(
      vectors,
      Array.map((vector) => quantize(vector)),
    ),
  } satisfies Embedded;
});

export const embedTexts = ({
  priority,
  texts,
}: Readonly<{ priority: Priority; texts: readonly string[] }>): Effect.Effect<
  Embedded,
  EmbeddingError
> =>
  Array.match(texts, {
    onEmpty: () => Effect.succeed({ status: "embedded", vectors: [] }),
    onNonEmpty: (nonEmpty) => embedWithin(priority, nonEmpty),
  });

export type { EmbeddingError };
