import { runWorkersAi } from "@r_masseater/workers-otel/workers-tracing/workers-ai";
import { SERVICE_NAME } from "@repo/shared-util-site";
import { env } from "cloudflare:workers";
import { Array, Effect, Number, Option, pipe, Schedule, Schema, String as Str } from "effect";

import { settleNeurons, spendNeurons } from "./budget.server.ts";
import type { Priority } from "./budget.server.ts";
import { DIMENSIONS, quantize } from "./vector.ts";
import type { Quantized } from "./vector.ts";

/** @hime5 web.shared.ai.embedding-server.embed-model */
const EMBED_MODEL = "@cf/baai/bge-m3";
/** @hime5 web.shared.ai.embedding-server.neurons-per-million-tokens */
const NEURONS_PER_MILLION_TOKENS = 1075;
/** @hime5 web.shared.ai.embedding-server.priced-tokens */
const PRICED_TOKENS = 1_000_000;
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
    outOfCapacity: Schema.Boolean,
  },
) {}

/** @hime5 web.shared.ai.embedding-server.embedded */
export type Embedded =
  | Readonly<{ status: "embedded"; vectors: readonly Quantized[] }>
  | Readonly<{ status: "over-budget" }>;

const clip = (text: string): string => pipe(text, Str.slice(CLIP_START, MAX_CHARS));

const estimateNeurons = (texts: Array.NonEmptyReadonlyArray<string>): number =>
  (texts.length *
    (pipe(
      texts,
      Array.map((text) => clip(text).length),
      Array.max(Number.Order),
    ) +
      SPECIAL_TOKENS) *
    NEURONS_PER_MILLION_TOKENS) /
  PRICED_TOKENS;

const hasDimensions = (vectors: readonly (readonly number[])[]): boolean =>
  pipe(
    vectors,
    Array.every((vector) => vector.length === DIMENSIONS),
  );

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
          Option.filter((data) => data.length === texts.length && hasDimensions(data)),
        ),
      ),
    ),
    Effect.catchTags({
      WorkersAiError: (cause) =>
        Effect.fail(EmbeddingError.make({ cause, outOfCapacity: cause.outOfCapacity })),
      NoSuchElementError: () =>
        Effect.fail(
          EmbeddingError.make({
            cause: `${EMBED_MODEL} returned no embeddings`,
            outOfCapacity: false,
          }),
        ),
    }),
    Effect.retry({
      schedule: Schedule.exponential(RETRY_BASE),
      times: RETRY_TIMES,
      while: ({ outOfCapacity }) => !outOfCapacity,
    }),
  );

const embedWithin = Effect.fn(function* embedWithin(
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
