import { Array, Effect, Option, pipe, String } from "effect";

import type { MessageBody } from "#/crypto/index.server";

import { hmac, tokenOf } from "./hmac.server.ts";

/** @hime5 web.shared.guild-message.lib.phrases-server.longest-phrase */
const LONGEST_PHRASE = 15;
/** @hime5 web.shared.guild-message.lib.phrases-server.phrase-window-days */
export const PHRASE_WINDOW_DAYS = 30;
/** @hime5 web.shared.guild-message.lib.phrases-server.whitespace */
const WHITESPACE = /\s+/gu;
/** @hime5 web.shared.guild-message.lib.phrases-server.wordlike */
const WORDLIKE = /[\p{L}\p{Extended_Pictographic}]/u;
/** @hime5 web.shared.guild-message.lib.phrases-server.emoji-open */
const EMOJI_OPEN = "<";
/** @hime5 web.shared.guild-message.lib.phrases-server.emoji-close */
const EMOJI_CLOSE = ">";
/** @hime5 web.shared.guild-message.lib.phrases-server.animated-prefix */
const ANIMATED_PREFIX = "a:";
/** @hime5 web.shared.guild-message.lib.phrases-server.static-prefix */
const STATIC_PREFIX = ":";
/** @hime5 web.shared.guild-message.lib.phrases-server.skip-head */
const SKIP_HEAD = 1;
/** @hime5 web.shared.guild-message.lib.phrases-server.start */
const START = 0;
/** @hime5 web.shared.guild-message.lib.phrases-server.emoji-parts */
const EMOJI_PARTS = 2;
/** @hime5 web.shared.guild-message.lib.phrases-server.non-plain-markers */
const NON_PLAIN_MARKERS: readonly string[] = ["<@", "<#", "http://", "https://"];

/** @hime5 web.shared.guild-message.lib.phrases-server.phrase-kind */
export const PHRASE_KIND = { text: "text", emoji: "emoji", sticker: "sticker" } as const;

export const PHRASE_KINDS = [PHRASE_KIND.text, PHRASE_KIND.emoji, PHRASE_KIND.sticker] as const;

export type PhraseKind = (typeof PHRASE_KINDS)[number];

/** @hime5 web.shared.guild-message.lib.phrases-server.phrase */
export type Phrase = Readonly<{ kind: PhraseKind; key: string; label: string }>;

/** @hime5 web.shared.guild-message.lib.phrases-server.phrase-hash */
export type PhraseHash = Readonly<{ phrase: string; common: string }>;

export type PhraseSource = Pick<MessageBody, "content" | "stickers">;

/** @hime5 web.shared.guild-message.lib.phrases-server.hash-request */
export type HashRequest = Readonly<{
  searchKey: CryptoKey;
  commonKey: CryptoKey;
  source: PhraseSource;
}>;

/** @hime5 web.shared.guild-message.lib.phrases-server.label-request */
export type LabelRequest = Readonly<{ searchKey: CryptoKey; source: PhraseSource; phrase: string }>;

const isAsciiDigit = (char: string): boolean => char >= "0" && char <= "9";

const isAsciiWord = (char: string): boolean =>
  (char >= "a" && char <= "z") ||
  (char >= "A" && char <= "Z") ||
  isAsciiDigit(char) ||
  char === "_";

const isDigits = (text: string): boolean =>
  String.isNonEmpty(text) && Array.every(String.split("")(text), isAsciiDigit);

const isWord = (text: string): boolean =>
  String.isNonEmpty(text) && Array.every(String.split("")(text), isAsciiWord);

const stripEmojiPrefix = (body: string): Option.Option<string> => {
  if (String.startsWith(ANIMATED_PREFIX)(body)) {
    return Option.some(String.slice(ANIMATED_PREFIX.length)(body));
  }
  if (String.startsWith(STATIC_PREFIX)(body)) {
    return Option.some(String.slice(STATIC_PREFIX.length)(body));
  }
  return Option.none();
};

const emojiIn = (segment: string): Option.Option<Phrase> =>
  pipe(
    segment,
    String.indexOf(EMOJI_CLOSE),
    Option.map((end) => String.slice(START, end)(segment)),
    Option.flatMap(stripEmojiPrefix),
    Option.map(String.split(STATIC_PREFIX)),
    Option.filter((parts) => parts.length === EMOJI_PARTS),
    Option.flatMap(([name, id]) =>
      Option.all({
        name: Option.filter(Option.fromUndefinedOr(name), isWord),
        id: Option.filter(Option.fromUndefinedOr(id), isDigits),
      }),
    ),
    Option.map(({ name, id }): Phrase => ({
      kind: PHRASE_KIND.emoji,
      key: `emoji:${id}`,
      label: `:${name}:`,
    })),
  );

const emojiPhrases = (content: string): readonly Phrase[] =>
  pipe(
    content,
    String.split(EMOJI_OPEN),
    Array.drop(SKIP_HEAD),
    Array.map(emojiIn),
    Array.getSomes,
  );

const normalize = (text: string): string =>
  pipe(
    text,
    String.normalize("NFKC"),
    String.toLowerCase,
    String.trim,
    String.replaceAll(WHITESPACE, " "),
  );

const isShort = (text: string): boolean => Array.fromIterable(text).length <= LONGEST_PHRASE;

const isPlainText = (text: string): boolean =>
  pipe(
    NON_PLAIN_MARKERS,
    Array.every((marker) => !String.includes(marker)(text)),
  ) && Array.isReadonlyArrayEmpty(emojiPhrases(text));

const isWordlike = ({ kind, label }: Phrase): boolean =>
  kind !== PHRASE_KIND.text || WORDLIKE.test(label);

const textPhrase = (content: string): Option.Option<Phrase> =>
  Option.some(normalize(content)).pipe(
    Option.filter(String.isNonEmpty),
    Option.filter(isShort),
    Option.filter(isPlainText),
    Option.map((text): Phrase => ({ kind: PHRASE_KIND.text, key: `text:${text}`, label: text })),
    Option.filter(isWordlike),
  );

const stickerPhrases = (stickers: readonly string[]): readonly Phrase[] =>
  pipe(
    stickers,
    Array.map((name): Phrase => ({
      kind: PHRASE_KIND.sticker,
      key: `sticker:${name}`,
      label: name,
    })),
  );

const phrasesOf = ({ content, stickers }: PhraseSource): readonly Phrase[] =>
  Array.dedupeWith(
    [...Option.toArray(textPhrase(content)), ...emojiPhrases(content), ...stickerPhrases(stickers)],
    (left, right) => left.key === right.key,
  );

export const phraseHashes = ({
  searchKey,
  commonKey,
  source,
}: HashRequest): Effect.Effect<readonly PhraseHash[]> =>
  Effect.forEach(
    phrasesOf(source),
    ({ key }) =>
      Effect.all(
        {
          phrase: Effect.map(hmac({ key: searchKey, text: key }), tokenOf),
          common: Effect.map(hmac({ key: commonKey, text: key }), tokenOf),
        },
        { concurrency: 1 },
      ),
    { concurrency: 1 },
  );

export const labelOf = ({
  searchKey,
  source,
  phrase,
}: LabelRequest): Effect.Effect<Option.Option<Phrase>> =>
  Effect.findFirst(phrasesOf(source), (candidate) =>
    hmac({ key: searchKey, text: candidate.key }).pipe(
      Effect.map((signed) => tokenOf(signed) === phrase),
    ),
  );
