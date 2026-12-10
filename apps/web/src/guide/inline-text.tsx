import { Array, Match, pipe, String as Str } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.features.guide.ui.inline-text.code-mark */
const CODE_MARK = "`";
/** @hime5 web.features.guide.ui.inline-text.step */
const STEP = 1;
/** @hime5 web.features.guide.ui.inline-text.start */
const START = 0;

/** @hime5 web.features.guide.ui.inline-text.part */
type Part = Readonly<{ kind: "text" | "code"; value: string }>;

const tokenize = (text: string): readonly Part[] => {
  const parts: Part[] = [];
  let cursor = START;
  while (cursor < text.length) {
    const open = text.indexOf(CODE_MARK, cursor);
    if (open < START) {
      parts.push({ kind: "text", value: Str.slice(cursor)(text) });
      break;
    }
    const close = text.indexOf(CODE_MARK, open + STEP);
    if (close < START) {
      parts.push({ kind: "text", value: Str.slice(cursor)(text) });
      break;
    }
    if (close === open + STEP) {
      parts.push({ kind: "text", value: Str.slice(cursor, close + STEP)(text) });
      cursor = close + STEP;
      continue;
    }
    if (open > cursor) {
      parts.push({ kind: "text", value: Str.slice(cursor, open)(text) });
    }
    parts.push({ kind: "code", value: Str.slice(open + STEP, close)(text) });
    cursor = close + STEP;
  }
  return parts;
};

const segment = ({ kind, value }: Part): ReactNode =>
  Match.value(kind).pipe(
    Match.when("code", () => (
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
