import "./finale.css";
import { verbatim } from "@r_masseater/plover";
import { act, scrolled } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import miru from "#/brand/cutin-miru.svg";

import { memberName } from "./fragment-parts.ts";
import { FRAGMENTS } from "./fragments.ts";
import type { Fragment } from "./fragments.ts";

/** @hime5 site.landing.acts.finale.words */
const WORDS = ["ミルが", "ぜんぶ", "見つけてきたよ！"] as const;

/** @hime5 site.landing.acts.finale.sparks */
const SPARKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

const cardOf =
  (html: Html.Tags<never>) =>
  ({ member, text }: Fragment): View.Content<never> =>
    html.li
      .class("finale-frag")
      .children(memberName(html, member), html.span.children(verbatim(text)));

/**
 * @hime5 site.landing.acts.finale.results
 * @stability experimental
 */
export const results = act({
  clock: scrolled({ screens: 3 }),
  stage: "cover",
  still: 0.8,
  view: (html) => {
    const words = pipe(
      WORDS,
      Arr.map((word) => html.span.class("finale-word").children(verbatim(word))),
    );
    const sparks = pipe(
      SPARKS,
      Arr.map((spark) => html.span.class(`finale-spark spark-${spark}`)),
    );
    const cards = pipe(FRAGMENTS, Arr.map(cardOf(html)));
    const label = html.span.class("finale-label").children(verbatim("キャンプの思い出"));
    const unit = html.span.class("finale-unit").children(verbatim("件"));
    const number = html.span.class("finale-number").children(verbatim("8"), unit);
    return html.div
      .class("finale")
      .children(
        html.span.class("finale-dim"),
        html.span.class("finale-lines"),
        html.span.class("finale-burst"),
        html.span.class("finale-slab"),
        html.span.class("finale-stripe"),
        html.span.class("finale-ring"),
        html.ul.class("finale-frags").children(...cards),
        html.img.class("finale-miru").attrs({ src: miru, alt: "" }),
        ...sparks,
        html.p.class("finale-title").children(...words),
        html.p.class("finale-count").children(label, number),
      );
  },
});
