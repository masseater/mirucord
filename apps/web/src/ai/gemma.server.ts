import { Array, Effect, Option } from "effect";

import { settleNeurons } from "./budget.server.ts";

/** @hime5 web.shared.ai.gemma-server.gemma-model */
export const GEMMA_MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** @hime5 web.shared.ai.gemma-server.input-neurons-per-million */
const INPUT_NEURONS_PER_MILLION = 9091;
/** @hime5 web.shared.ai.gemma-server.output-neurons-per-million */
const OUTPUT_NEURONS_PER_MILLION = 27_273;
/** @hime5 web.shared.ai.gemma-server.priced-tokens */
const PRICED_TOKENS = 1_000_000;

/** @hime5 web.shared.ai.gemma-server.tokens */
export type Tokens = Readonly<{ input: number; output: number }>;

export const gemmaNeurons = ({ input, output }: Tokens): number =>
  (input * INPUT_NEURONS_PER_MILLION + output * OUTPUT_NEURONS_PER_MILLION) / PRICED_TOKENS;

/** @hime5 web.shared.ai.gemma-server.gemma-output */
export type GemmaOutput = Readonly<{
  choices: readonly Readonly<{ message: Readonly<{ content?: string | null }> }>[];
  usage?: Readonly<{ prompt_tokens: number; completion_tokens: number }>;
}>;

/** @hime5 web.shared.ai.gemma-server.settlement */
export type Settlement = Readonly<{ output: GemmaOutput; reserved: number }>;

export const settleGemma = ({ output, reserved }: Settlement): Effect.Effect<void> =>
  Option.match(Option.fromUndefinedOr(output.usage), {
    onNone: () => Effect.void,
    onSome: ({ prompt_tokens, completion_tokens }) =>
      settleNeurons(gemmaNeurons({ input: prompt_tokens, output: completion_tokens }) - reserved),
  });

export const gemmaText = ({ choices }: GemmaOutput): Option.Option<string> =>
  Array.head(choices).pipe(Option.flatMap(({ message }) => Option.fromNullishOr(message.content)));
