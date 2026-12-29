import "./cut-in.css";
import { verbatim } from "@r_masseater/plover";
import { act, scrolled } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";

import miru from "#/brand/cutin-miru.svg";

/** @hime5 site.landing.acts.cut-in.lines */
const LINES = ["ぜんぶ集めて", "くるよ！"];

/**
 * @hime5 site.landing.acts.cut-in.gather
 * @stability experimental
 */
export const gather = act({
  clock: scrolled({ screens: 2.8 }),
  stage: "cover",
  still: 0.5,
  view: (html) => {
    const lead = html.span.class("cutin-lead").children(verbatim("ミルが"));
    const lines = pipe(
      LINES,
      Arr.map((line) => html.span.children(verbatim(line))),
    );
    return html.div
      .class("cutin")
      .children(
        html.span.class("cutin-dim"),
        html.span.class("cutin-flash"),
        html.span.class("cutin-lines"),
        html.span.class("cutin-band cutin-band-sub"),
        html.span.class("cutin-band"),
        html.img.class("cutin-miru").attrs({ src: miru, alt: "" }),
        html.p.class("cutin-title").children(lead, ...lines),
      );
  },
});
