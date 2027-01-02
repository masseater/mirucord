import { verbatim } from "@r_masseater/plover";
import { Code } from "@r_masseater/plover/ui";
import { Array as Arr, Match, String as Str, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

/** @hime5 site.guide.inline-text.code-mark */
const CODE_MARK = "`";
/** @hime5 site.guide.inline-text.place-kinds */
const PLACE_KINDS = 2;
/** @hime5 site.guide.inline-text.code-place */
const CODE_PLACE = 1;

const partOf =
  (html: Html.H<never>) =>
  (part: string, place: number): View.Content<never> =>
    Match.value(place % PLACE_KINDS).pipe(
      Match.when(CODE_PLACE, () =>
        Code(html.code).attr("translate", "no").children(verbatim(part)),
      ),
      Match.orElse(() => html.span.children(verbatim(part))),
    );

/** @stability experimental */
export const inlineText = (html: Html.H<never>, text: string): readonly View.Content<never>[] =>
  pipe(text, Str.split(CODE_MARK), Arr.map(partOf(html)));
