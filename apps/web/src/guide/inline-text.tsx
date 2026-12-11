import { Array, Match, Option, pipe, String as Str } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.features.guide.ui.inline-text.code-mark */
const CODE_MARK = "`";
/** @hime5 web.features.guide.ui.inline-text.step */
const STEP = 1;
/** @hime5 web.features.guide.ui.inline-text.start */
const START = 0;

/** @hime5 web.features.guide.ui.inline-text.part */
type Part = Readonly<{ kind: "plain" | "inline-code"; value: string }>;

const indexOfCode = (text: string, from: number): Option.Option<number> =>
  pipe(
    Str.slice(from)(text),
    Str.indexOf(CODE_MARK),
    Option.map((offset) => from + offset),
  );

const partsForSpan = (
  text: string,
  cursor: number,
  [open, close]: readonly [number, number],
): readonly Part[] => {
  if (close === open + STEP) {
    return [{ kind: "plain", value: Str.slice(cursor, close + STEP)(text) }];
  }
  return [
    { kind: "plain", value: Str.slice(cursor, open)(text) },
    { kind: "inline-code", value: Str.slice(open + STEP, close)(text) },
  ];
};

const nextChunk = (
  text: string,
  cursor: number,
): Option.Option<readonly [readonly Part[], number]> => {
  if (cursor >= text.length) {
    return Option.none();
  }
  const open = indexOfCode(text, cursor);
  if (Option.isNone(open)) {
    return Option.some([[{ kind: "plain", value: Str.slice(cursor)(text) }], text.length]);
  }
  const close = indexOfCode(text, open.value + STEP);
  if (Option.isNone(close)) {
    return Option.some([[{ kind: "plain", value: Str.slice(cursor)(text) }], text.length]);
  }
  return Option.some([partsForSpan(text, cursor, [open.value, close.value]), close.value + STEP]);
};

const tokenize = (text: string): readonly Part[] =>
  Array.flatten(Array.unfold(START, (cursor) => nextChunk(text, cursor)));

const segment = ({ kind, value }: Part): ReactNode =>
  Match.value(kind).pipe(
    Match.when("inline-code", () => (
      <code
        key={`code:${value}`}
        className="bg-dc-rail text-dc-bright rounded-sm px-1.5 py-0.5 font-mono text-sm wrap-anywhere"
      >
        {value}
      </code>
    )),
    Match.orElse(() => <span key={`text:${value}`}>{value}</span>),
  );

export const InlineText = ({ text }: Readonly<{ text: string }>): ReactNode =>
  pipe(
    text,
    tokenize,
    Array.filter(({ value }) => value !== ""),
    Array.map((part) => segment(part)),
  );
