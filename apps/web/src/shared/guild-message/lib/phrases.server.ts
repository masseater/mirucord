import { Array, Effect, Option, pipe, String } from "effect";

import type { MessageBody } from "#/shared/crypto/index.server";
import { hmac, tokenOf } from "#/shared/guild-message/lib/hmac.server";

/** @hime5 web.shared.guild-message.lib.phrases-server.longest-phrase */
const LONGEST_PHRASE = 15;
/** @hime5 web.shared.guild-message.lib.phrases-server.phrase-window-days */
export const PHRASE_WINDOW_DAYS = 30;
/** @hime5 web.shared.guild-message.lib.phrases-server.custom-emoji */
const CUSTOM_EMOJI = /<a?:(?<name>\w+):(?<id>\d+)>/gu;
/** @hime5 web.shared.guild-message.lib.phrases-server.not-plain-text */
const NOT_PLAIN_TEXT = /<a?:\w+:\d+>|<[@#]|https?:\/\//u;
/** @hime5 web.shared.guild-message.lib.phrases-server.whitespace */
const WHITESPACE = /\s+/gu;
/** @hime5 web.shared.guild-message.lib.phrases-server.wordlike */
const WORDLIKE = /[\p{L}\p{Extended_Pictographic}]/u;

/** @hime5 web.shared.guild-message.lib.phrases-server.phrase-kind */
export type PhraseKind = "text" | "emoji" | "sticker";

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

const normalize = (text: string): string =>
  pipe(
    text,
    String.normalize("NFKC"),
    String.toLowerCase,
    String.trim,
    String.replaceAll(WHITESPACE, " "),
  );

const isShort = (text: string): boolean => Array.fromIterable(text).length <= LONGEST_PHRASE;

const isPlainText = (text: string): boolean => !NOT_PLAIN_TEXT.test(text);

const isWordlike = ({ kind, label }: Phrase): boolean => kind !== "text" || WORDLIKE.test(label);

const textPhrase = (content: string): Option.Option<Phrase> =>
  Option.some(normalize(content)).pipe(
    Option.filter(String.isNonEmpty),
    Option.filter(isShort),
    Option.filter(isPlainText),
    Option.map((text): Phrase => ({ kind: "text", key: `text:${text}`, label: text })),
    Option.filter(isWordlike),
  );

const emojiPhrases = (content: string): readonly Phrase[] =>
  pipe(
    content,
    String.matchAll(CUSTOM_EMOJI),
    Array.fromIterable,
    Array.flatMap(({ groups }) =>
      pipe(
        Option.toArray(Option.fromUndefinedOr(groups)),
        Array.map(({ name, id }): Phrase => ({
          kind: "emoji",
          key: `emoji:${id}`,
          label: `:${name}:`,
        })),
      ),
    ),
  );

const stickerPhrases = (stickers: readonly string[]): readonly Phrase[] =>
  pipe(
    stickers,
    Array.map((name): Phrase => ({ kind: "sticker", key: `sticker:${name}`, label: name })),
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
