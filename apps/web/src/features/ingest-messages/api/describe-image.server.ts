import { runWorkersAi } from "@r_masseater/masseater-utils/workers-tracing/workers-ai";
import { env } from "cloudflare:workers";
import { Effect, Option, Schedule, Schema, String } from "effect";

import {
  GEMMA_MODEL,
  gemmaNeurons,
  gemmaText,
  settleGemma,
  spendNeurons,
} from "#/shared/ai/index.server";
import type { GemmaOutput } from "#/shared/ai/index.server";
import { SERVICE_NAME } from "#/shared/config";
import { fetchBase64 } from "#/shared/http/index.server";

/** @hime5 web.features.ingest-messages.api.describe-image-server.describe-model */
export const DESCRIBE_MODEL = GEMMA_MODEL;
/** @hime5 web.features.ingest-messages.api.describe-image-server.max-tokens */
const MAX_TOKENS = 160;
/** @hime5 web.features.ingest-messages.api.describe-image-server.retry-times */
const RETRY_TIMES = 2;
/** @hime5 web.features.ingest-messages.api.describe-image-server.retry-base */
const RETRY_BASE = "500 millis";
/** @hime5 web.features.ingest-messages.api.describe-image-server.max-image-bytes */
const MAX_IMAGE_BYTES = 4_000_000;
/** @hime5 web.features.ingest-messages.api.describe-image-server.reserved-input-tokens */
const RESERVED_INPUT_TOKENS = 1000;
/** @hime5 web.features.ingest-messages.api.describe-image-server.describable-types */
const DESCRIBABLE_TYPES: ReadonlySet<string> = new Set(["image/jpeg", "image/png", "image/webp"]);
/** @hime5 web.features.ingest-messages.api.describe-image-server.prompt */
const PROMPT =
  "この画像を検索で見つけられるよう、日本語で1〜2文で説明してください。写っている物や料理の名前、読める文字があればその内容を具体的に書いてください。説明だけを答えてください。";

const taggedError = Schema.TaggedError;

class DescribeError extends taggedError<DescribeError, { readonly brand: unique symbol }>()(
  "DescribeError",
  {
    stage: Schema.Literals(["budget", "capacity", "fetch", "model"]),
    reason: Schema.String,
  },
) {}

const reasonOf = (cause: unknown): string =>
  Option.liftPredicate(cause, (value): value is Error => value instanceof Error).pipe(
    Option.match({ onNone: () => "unknown", onSome: ({ name, message }) => `${name}: ${message}` }),
  );

/** @hime5 web.features.ingest-messages.api.describe-image-server.image-source */
export type ImageSource = Readonly<{ url: string; contentType: string; size: number }>;

export const isDescribable = ({ contentType, size }: ImageSource): boolean =>
  DESCRIBABLE_TYPES.has(contentType) && size <= MAX_IMAGE_BYTES;

/** @hime5 web.features.ingest-messages.api.describe-image-server.fetched-image */
type FetchedImage = Readonly<{ data: string; contentType: string }>;

const fetchImage = ({
  url,
  contentType,
}: ImageSource): Effect.Effect<FetchedImage, DescribeError> =>
  fetchBase64(url).pipe(
    Effect.mapBoth({
      onSuccess: (data) => ({ data, contentType }),
      onFailure: (reason) => DescribeError.make({ stage: "fetch", reason }),
    }),
  );

/** @hime5 web.features.ingest-messages.api.describe-image-server.reserved-neurons */
const RESERVED_NEURONS = gemmaNeurons({ input: RESERVED_INPUT_TOKENS, output: MAX_TOKENS });

/** @hime5 web.features.ingest-messages.api.describe-image-server.reserve-neurons */
const reserveNeurons = spendNeurons("live", RESERVED_NEURONS).pipe(
  Effect.filterOrFail(
    (granted) => granted,
    () => DescribeError.make({ stage: "budget", reason: "daily neuron budget spent" }),
  ),
);

const runModel = ({ data, contentType }: FetchedImage): Effect.Effect<string, DescribeError> =>
  runWorkersAi({
    operation: "chat",
    model: DESCRIBE_MODEL,
    prompt: "image-description",
    caller: SERVICE_NAME,
    call: (options): Promise<GemmaOutput> =>
      env.AI.run(
        DESCRIBE_MODEL,
        {
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: PROMPT },
                { type: "image_url", image_url: { url: `data:${contentType};base64,${data}` } },
              ],
            },
          ],
          max_tokens: MAX_TOKENS,
          chat_template_kwargs: { enable_thinking: false },
        },
        options,
      ),
  }).pipe(
    Effect.mapError(({ cause, outOfCapacity }) => {
      if (outOfCapacity) {
        return DescribeError.make({ stage: "capacity", reason: reasonOf(cause) });
      }
      return DescribeError.make({ stage: "model", reason: reasonOf(cause) });
    }),
    Effect.tap((output) => settleGemma({ output, reserved: RESERVED_NEURONS })),
    Effect.map((output) =>
      Option.match(gemmaText(output), { onNone: () => "", onSome: String.trim }),
    ),
  );

const describeWithClient = (source: ImageSource): Effect.Effect<Option.Option<string>> =>
  fetchImage(source).pipe(
    Effect.flatMap((image) => reserveNeurons.pipe(Effect.andThen(runModel(image)))),
    Effect.retry({
      schedule: Schedule.exponential(RETRY_BASE),
      times: RETRY_TIMES,
      while: ({ stage }) => stage !== "budget" && stage !== "capacity",
    }),
    Effect.map(Option.liftPredicate(String.isNonEmpty)),
    Effect.catchTag("DescribeError", ({ stage, reason }) =>
      Effect.logWarning("Could not describe an image").pipe(
        Effect.annotateLogs({ stage, reason }),
        Effect.as(Option.none<string>()),
      ),
    ),
  );

export const describeImage = (source: ImageSource): Effect.Effect<Option.Option<string>> =>
  describeWithClient(source).pipe(Effect.withSpan("describeImage"));
