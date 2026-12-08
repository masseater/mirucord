import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, Schema, String as Str } from "effect";
import { vi } from "vite-plus/test";

import { registerGetServer } from "#/features/get-server/api/get-server.server";
import { ListServerPhrasesOutput } from "#/features/get-server/model/server-phrases-output";
import { GUILD_A, userToolCaller } from "#/shared/guild-message/index.test.support";

const callTool = userToolCaller([registerGetServer]);

export type ModelAnswers = Readonly<{ common: string; note: string }>;

export const prompts: string[] = [];

const decodePhrases = Schema.decodeUnknownEffect(ListServerPhrasesOutput);

export const listPhrases = callTool({
  name: "get_server",
  args: { serverId: GUILD_A },
}).pipe(
  Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodePhrases)),
  Effect.map(({ phrases }) => phrases),
  Effect.orDie,
);

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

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
