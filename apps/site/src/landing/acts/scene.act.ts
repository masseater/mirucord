import "./scene.css";
import { verbatim } from "@r_masseater/plover";
import { act, scrolled } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import mascot from "#/brand/mascot.webp";

import { CAPTIONS } from "./captions.ts";
import { foundText } from "./count-found.ts";
import { memberName, placeOf } from "./fragment-parts.ts";
import { FRAGMENTS } from "./fragments.ts";
import type { Fragment } from "./fragments.ts";

/** @hime5 site.landing.acts.scene.ghosts */
const GHOSTS = ["wide", "half", "widest", "long", "wide", "half"] as const;

const cardOf =
  (html: Html.Tags<never>) =>
  ({ place, member, text }: Fragment): View.Content<never> => {
    const ghosts = pipe(
      GHOSTS,
      Arr.map((size) => html.span.class(`scene-ghost ${size}`)),
    );
    const others = html.span.class("scene-ghosts").children(...ghosts);
    const view = html.span.class("scene-window").children(others);
    const words = html.span.children(verbatim(text));
    const box = html.span.class("scene-box");
    return html.li
      .class("scene-frag")
      .children(
        box.children(html.span.class("scene-ring"), placeOf(html, place), view),
        html.span.class("scene-said").children(memberName(html, member), words),
      );
  };

const captionOf =
  (html: Html.Tags<never>) =>
  (lines: readonly string[]): View.Content<never> => {
    const words = pipe(
      lines,
      Arr.map((line) => html.span.children(verbatim(line))),
    );
    return html.p.class("scene-caption").children(...words);
  };

/**
 * @hime5 site.landing.acts.scene.scatter
 * @stability experimental
 */
export const scatter = act({
  clock: scrolled({ screens: 6.8 }),
  still: 0.2,
  view: (html) => {
    const cards = pipe(FRAGMENTS, Arr.map(cardOf(html)));
    const captions = pipe(CAPTIONS, Arr.map(captionOf(html)));
    return html.div
      .class("scene")
      .children(
        html.ul.class("scene-frags").children(...cards),
        ...captions,
        html.img.class("scene-miru").attrs({ src: mascot, alt: "" }),
        html.p.class("scene-count").children(verbatim("みっけ 0 件")),
      );
  },
  play: (root, progress) => {
    const counts = pipe(root.querySelectorAll(".scene-count"), Arr.fromIterable);
    const step = (): void => {
      for (const count of counts) {
        count.textContent = foundText(progress());
      }
      globalThis.requestAnimationFrame(step);
    };
    step();
  },
});
