import { verbatim } from "@r_masseater/plover";
import { Code } from "@r_masseater/plover/ui";
import { Array as Arr, Match, String as Str, pipe } from "effect";

import type { Drawing, Shown } from "#/ui/index.ts";

/** @hime5 site.guide.inline-text.code-mark */
const CODE_MARK = "`";
/** @hime5 site.guide.inline-text.pair */
const PAIR = 2;
/** @hime5 site.guide.inline-text.code-place */
const CODE_PLACE = 1;

const partOf =
  (html: Drawing<never>) =>
  (part: string, place: number): Shown<never> =>
    Match.value(place % PAIR).pipe(
      Match.when(CODE_PLACE, () =>
        Code(html.code).attr("translate", "no").children(verbatim(part)),
      ),
      Match.orElse(() => html.span.children(verbatim(part))),
    );

/** @stability experimental */
export const inlineText = (html: Drawing<never>, text: string): readonly Shown<never>[] =>
  pipe(text, Str.split(CODE_MARK), Arr.map(partOf(html)));
