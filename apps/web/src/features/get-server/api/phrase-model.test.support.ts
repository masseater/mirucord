import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, Schema, String as Str } from "effect";
import { vi } from "vite-plus/test";

import { registerGetServer } from "#/features/get-server/api/get-server.server";
import { ListServerPhrasesOutput } from "#/features/get-server/model/server-phrases-output";
import { GUILD_A, userToolCaller } from "#/shared/guild-message/index.test.support";

const callTool = userToolCaller([registerGetServer]);

/** @hime5 web.test.features.get-server.api.phrase-model-support.model-answers */
export type ModelAnswers = Readonly<{ common: string; note: string }>;

/** @hime5 web.test.features.get-server.api.phrase-model-support.prompts */
export const prompts: string[] = [];

const decodePhrases = Schema.decodeUnknownEffect(ListServerPhrasesOutput);

/** @hime5 web.test.features.get-server.api.phrase-model-support.list-phrases */
export const listPhrases = callTool({
  name: "get_server",
  args: { serverId: GUILD_A },
}).pipe(
  Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodePhrases)),
  Effect.map(({ phrases }) => phrases),
  Effect.orDie,
);

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

/** @hime5 web.test.features.get-server.api.phrase-model-support.model-reply */
type ModelReply = Readonly<{ choices: readonly Readonly<{ message: { content: string } }>[] }>;

const answerFor = (
  { common, note }: ModelAnswers,
  prompt: string,
): Effect.Effect<string, Schema.SchemaError> => {
  if (pipe(prompt, Str.includes(`「${common}」`))) {
    return encodeJson({ type: "common", note: "" });
  }
  return encodeJson({ type: "server", note });
};

const answerModel = (answers: ModelAnswers, inputs: unknown): Effect.Effect<ModelReply> =>
  Effect.gen(function* answered() {
    const prompt = yield* encodeJson(inputs);
    prompts.push(prompt);
    const answer = yield* answerFor(answers, prompt);
    const content = pipe(["```json", answer, "```"], Array.join("\n"));
    return { choices: [{ message: { content } }] };
  }).pipe(Effect.orDie);

export const mockPhraseModel = (answers: ModelAnswers): void => {
  vi.spyOn(env.AI, "run").mockImplementation((_model, inputs) => run(answerModel(answers, inputs)));
};
