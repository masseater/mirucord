import { runWorkersAi } from "@r_masseater/workers-otel/workers-tracing/workers-ai";
import { SERVICE_NAME } from "@repo/shared-util-site";
import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, Schema, String } from "effect";

import { GEMMA_MODEL, gemmaNeurons, gemmaText, settleGemma, spendNeurons } from "#/ai/index.server";
import type { GemmaOutput } from "#/ai/index.server";
import type { MessageBody } from "#/crypto/index.server";
import { PHRASE_KIND } from "#/guild-message/index.server";
import type { Phrase } from "#/guild-message/index.server";
import { fetchBase64 } from "#/server/http/index.server";

import { narrowNote } from "./phrase-narrow.server.ts";

/** @hime5 web.features.get-server.api.phrase-annotate-server.max-tokens */
const MAX_TOKENS = 240;
/** @hime5 web.features.get-server.api.phrase-annotate-server.reserved-input-tokens */
const RESERVED_INPUT_TOKENS = 3000;
/** @hime5 web.features.get-server.api.phrase-annotate-server.reserved-neurons */
const RESERVED_NEURONS = gemmaNeurons({ input: RESERVED_INPUT_TOKENS, output: MAX_TOKENS });
/** @hime5 web.features.get-server.api.phrase-annotate-server.excerpt-length */
const EXCERPT_LENGTH = 100;
/** @hime5 web.features.get-server.api.phrase-annotate-server.excerpt-start */
const EXCERPT_START = 0;
/** @hime5 web.features.get-server.api.phrase-annotate-server.shortest-name */
const SHORTEST_NAME = 2;
/** @hime5 web.features.get-server.api.phrase-annotate-server.speakers */
const SPEAKERS = "ABCDEFGHIJ";
/** @hime5 web.features.get-server.api.phrase-annotate-server.other-speaker */
const OTHER_SPEAKER = "他";
/** @hime5 web.features.get-server.api.phrase-annotate-server.number-from */
const NUMBER_FROM = 1;
/** @hime5 web.features.get-server.api.phrase-annotate-server.emoji-prefix */
const EMOJI_PREFIX = "emoji:";
/** @hime5 web.features.get-server.api.phrase-annotate-server.open-brace */
const OPEN_BRACE = "{";
/** @hime5 web.features.get-server.api.phrase-annotate-server.close-brace */
const CLOSE_BRACE = "}";
/** @hime5 web.features.get-server.api.phrase-annotate-server.brace-offset */
const BRACE_OFFSET = 1;

/** @hime5 web.features.get-server.api.phrase-annotate-server.note-subject */
export type NoteSubject = Readonly<{ phrase: string; label: Phrase; uses: number; people: number }>;

/** @hime5 web.features.get-server.api.phrase-annotate-server.opened-sample */
export type OpenedSample = Readonly<{
  before: readonly MessageBody[];
  use: MessageBody;
  after: readonly MessageBody[];
}>;

/** @hime5 web.features.get-server.api.phrase-annotate-server.note-input */
export type NoteInput = NoteSubject & Readonly<{ samples: readonly OpenedSample[] }>;

/** @hime5 web.features.get-server.api.phrase-annotate-server.note */
export type Note =
  | Readonly<{ status: "common" }>
  | Readonly<{ status: "server"; note: string | null }>
  | Readonly<{ status: "unknown" }>;

/** @hime5 web.features.get-server.api.phrase-annotate-server.answer */
const Answer = Schema.fromJsonString(
  Schema.Struct({ type: Schema.Literals(["common", "server"]), note: Schema.String }),
);
const decodeAnswer = Schema.decodeUnknownOption(Answer);

type Answered = typeof Answer.Type;

/** @hime5 web.features.get-server.api.phrase-annotate-server.image */
type Image = Readonly<{ data: string; contentType: string }>;

export const excerptOf = ({ content, stickers }: MessageBody): string =>
  pipe(
    [
      content,
      ...pipe(
        stickers,
        Array.map((name) => `[sticker: ${name}]`),
      ),
    ],
    Array.filter((text) => String.isNonEmpty(text)),
    Array.join(" "),
    String.slice(EXCERPT_START, EXCERPT_LENGTH),
  );

const speakerOf =
  (names: readonly string[]) =>
  ({ authorName }: MessageBody): string =>
    pipe(
      SPEAKERS,
      String.at(names.indexOf(authorName)),
      Option.getOrElse(() => OTHER_SPEAKER),
    );

const lineOf = (speaker: string, body: MessageBody, mark: string): string =>
  `${mark}${speaker}: ${pipe(excerptOf(body), String.replaceAll("\n", " "))}`;

const sampleText = ({ before, use, after }: OpenedSample, index: number): string => {
  const names = Array.dedupe(
    pipe(
      [...before, use, ...after],
      Array.map(({ authorName }) => authorName),
    ),
  );
  const speaker = speakerOf(names);
  return pipe(
    [
      `例${index + NUMBER_FROM}`,
      ...pipe(
        before,
        Array.map((body) => lineOf(speaker(body), body, "  ")),
      ),
      lineOf(speaker(use), use, "▶ "),
      ...pipe(
        after,
        Array.map((body) => lineOf(speaker(body), body, "  ")),
      ),
    ],
    Array.join("\n"),
  );
};

const promptOf = ({ label, uses, people, samples }: NoteInput): string => {
  const examples = pipe(
    samples,
    Array.map((sample, index) => sampleText(sample, index)),
    Array.join("\n\n"),
  );
  const subject = Option.match(
    Option.liftPredicate(label.kind, (kind) => kind === PHRASE_KIND.emoji),
    {
      onNone: () => `言葉「${label.label}」（種類: ${label.kind}）`,
      onSome: () => `添付画像のカスタム絵文字「${label.label}」`,
    },
  );
  return `あなたはDiscordサーバーの会話を読むAIのために、サーバー内でよく使われる言葉の用語集を作っています。
${subject}は、このサーバーで${uses}回、${people}人が使いました。
使用例を前後の発言と一緒に示します。▶が対象を含む発言です。発言者は例ごとにA、Bなどの仮名にしています。

${examples}

まず、これがどのサーバーでも普通に使う一般的な言葉・相づち・挨拶・数字なら common、このサーバー独自の意味や使われ方があるなら server と判定してください。
server なら、用語集の見出しの説明として note を書きます。
- 何を受けて使われ、何を表すかを言い切る。反応に使う絵文字や言葉は、▶の直前の発言の内容から、どんな発言にどんな気持ちで返しているかを読み取って書く。
- 毎回直後に決まった形の返答が来るなら、ボットのコマンドとして「〇〇を返すボットのコマンド」と書く。
- 絵文字なら、最初に見た目を短く書く。絵文字の名前や言葉そのものも手がかりにする。
- 60字以内。「あるいは」「様々な」「など」「相槌や反応として」のような、どの言葉にも当てはまる書き方をしない。
- 例をすべて読んでも共通点が一つも見つからないときだけ「意味は不明」と書く。
- 人物の名前や仮名、人物の評価、使用例にない固有名は書かない。
良い note の例（別のサーバーの言葉）:
- 「ﾜｶﾙ」: 相手の愚痴や体験談に強く共感したときに返す相づち。
- 「:pien:」: 涙目の顔の絵文字。失敗や残念な報告を受けて同情を示す。
- 「!roll」: サイコロの目を返すボットのコマンド。
次のJSONだけを答えてください: {"type":"common"か"server","note":"serverなら説明、commonなら空文字"}`;
};

const emojiUrl = (key: string): string =>
  `https://cdn.discordapp.com/emojis/${pipe(key, String.slice(EMOJI_PREFIX.length))}.png?size=128`;

const emojiImage = ({ key }: Phrase): Effect.Effect<Option.Option<Image>> =>
  Option.match(
    Option.liftPredicate(key, (value) => pipe(value, String.startsWith(EMOJI_PREFIX))),
    {
      onNone: () => Effect.succeedNone,
      onSome: (value) =>
        fetchBase64(emojiUrl(value)).pipe(
          Effect.map((data) => Option.some({ data, contentType: "image/png" })),
          Effect.orElseSucceed(() => Option.none<Image>()),
        ),
    },
  );

/** @hime5 web.features.get-server.api.phrase-annotate-server.content-part */
type ContentPart =
  | Readonly<{ type: "text"; text: string }>
  | Readonly<{ type: "image_url"; image_url: Readonly<{ url: string }> }>;

const contentOf = (prompt: string, image: Option.Option<Image>): readonly ContentPart[] => [
  { type: "text" as const, text: prompt },
  ...pipe(
    Option.toArray(image),
    Array.map(({ data, contentType }) => ({
      type: "image_url" as const,
      image_url: { url: `data:${contentType};base64,${data}` },
    })),
  ),
];

const extractJsonObject = (content: string): Option.Option<string> =>
  Option.all({
    start: String.indexOf(OPEN_BRACE)(content),
    end: String.lastIndexOf(CLOSE_BRACE)(content),
  }).pipe(
    Option.filter(({ start, end }) => end >= start),
    Option.map(({ start, end }) => String.slice(start, end + BRACE_OFFSET)(content)),
  );

const answerOf = (output: GemmaOutput): Option.Option<Answered> =>
  gemmaText(output).pipe(Option.flatMap(extractJsonObject), Option.flatMap(decodeAnswer));

const askModel = (input: NoteInput, image: Option.Option<Image>): Effect.Effect<GemmaOutput> =>
  runWorkersAi({
    operation: "chat",
    model: GEMMA_MODEL,
    prompt: "phrase-note",
    caller: SERVICE_NAME,
    call: (options): Promise<GemmaOutput> =>
      env.AI.run(
        GEMMA_MODEL,
        {
          messages: [{ role: "user", content: [...contentOf(promptOf(input), image)] }],
          max_tokens: MAX_TOKENS,
          chat_template_kwargs: { enable_thinking: false },
        },
        options,
      ),
  }).pipe(Effect.orDie, Effect.withSpan("annotatePhrase"));

const namesIn = (input: NoteInput): readonly string[] =>
  pipe(
    input.samples,
    Array.flatMap(({ before, use, after }) => [...before, use, ...after]),
    Array.map(({ authorName }) => authorName),
    Array.filter((name) => Array.fromIterable(name).length >= SHORTEST_NAME),
  );

const noteOf = (input: NoteInput, { type, note }: Answered): Note => {
  if (type === "common") {
    return { status: "common" };
  }
  const trimmed = String.trim(note);
  const unlabelled = pipe(trimmed, String.replaceAll(input.label.label, ""));
  const named = pipe(
    namesIn(input),
    Array.some((name) => pipe(unlabelled, String.includes(name))),
  );
  const shown = Option.liftPredicate(trimmed, (text) => String.isNonEmpty(text) && !named);
  return { status: "server", note: Option.getOrNull(shown) };
};

export const annotatePhrase = (input: NoteInput): Effect.Effect<Option.Option<Note>> =>
  spendNeurons("live", RESERVED_NEURONS).pipe(
    Effect.flatMap((granted) =>
      Option.match(
        Option.liftPredicate(granted, (value) => value),
        {
          onNone: () => Effect.succeedNone,
          onSome: () =>
            emojiImage(input.label).pipe(
              Effect.flatMap((image) => askModel(input, image)),
              Effect.tap((output) => settleGemma({ output, reserved: RESERVED_NEURONS })),
              Effect.flatMap((output) =>
                Option.match(answerOf(output), {
                  onNone: () => Effect.succeedNone,
                  onSome: (answer) =>
                    narrowNote({ label: input.label.label, note: answer.note }).pipe(
                      Effect.map((note) => Option.some(noteOf(input, { ...answer, note }))),
                    ),
                }),
              ),
            ),
        },
      ),
    ),
    Effect.catchCause((cause) =>
      Effect.logWarning("Could not annotate a phrase", cause).pipe(Effect.as(Option.none<Note>())),
    ),
  );
