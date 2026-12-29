import "./flow.css";
import { verbatim } from "@r_masseater/plover";
import { act, looped, scrolled } from "@r_masseater/plover/ui";
import { SERVICE_NAME } from "@repo/shared-util-site";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import claude from "#/brand/claude.svg";
import discord from "#/brand/discord.svg";
import mascot from "#/brand/mascot.webp";

/** @hime5 site.landing.acts.flow.layout */
type Layout = "flow-row" | "flow-column";

/** @hime5 site.landing.acts.flow.nodes */
const NODES = [
  { id: "server", image: discord, title: "みんなのサーバー", caption: "ミルを招待するだけ" },
  { id: "miru", image: mascot, title: SERVICE_NAME, caption: "鍵をかけてしまっておく" },
  { id: "ai", image: claude, title: "AI", caption: "話しかけるだけ" },
] as const;

/** @hime5 site.landing.acts.flow.links */
const LINKS = ["first", "second"] as const;

/** @hime5 site.landing.acts.flow.chips */
const CHIPS = ["one", "two", "three", "four"] as const;

/** @hime5 site.landing.acts.flow.protocol */
const PROTOCOL = "MCP";

const nodeOf =
  (html: Html.Tags<never>) =>
  ({ id, image, title, caption }: (typeof NODES)[number]): View.Content<never> =>
    html.div
      .class(`flow-node node-${id}`)
      .children(
        html.img.class("flow-mark").attrs({ src: image, alt: "" }),
        html.span.class("flow-title").children(verbatim(title)),
        html.span.class("flow-caption").children(verbatim(caption)),
      );

const diagramOf =
  (layout: Layout) =>
  (html: Html.Tags<never>): View.Content<never> => {
    const links = pipe(
      LINKS,
      Arr.map((link) =>
        html.span.class(`flow-link link-${link}`).children(html.span.class("flow-dash")),
      ),
    );
    const nodes = pipe(NODES, Arr.map(nodeOf(html)));
    const protocol = html.span.class("flow-protocol").children(verbatim(PROTOCOL));
    return html.div.class(`flow ${layout}`).children(...links, ...nodes, protocol);
  };

const chipsOf =
  (layout: Layout) =>
  (html: Html.Tags<never>): View.Content<never> => {
    const chips = pipe(
      CHIPS,
      Arr.map((chip) => html.span.class(`flow-chip chip-${chip}`)),
    );
    return html.div.class(`chips ${layout}`).children(...chips);
  };

/**
 * @hime5 site.landing.acts.flow.wide-diagram
 * @stability experimental
 */
export const wideDiagram = act({
  clock: looped("2.8 seconds"),
  stage: { width: { least: 608, most: 704 }, ratio: 3.125 },
  still: 0,
  view: diagramOf("flow-row"),
});

/**
 * @hime5 site.landing.acts.flow.tall-diagram
 * @stability experimental
 */
export const tallDiagram = act({
  clock: looped("2.8 seconds"),
  stage: { width: { least: 240, most: 320 }, ratio: 0.427 },
  still: 0,
  view: diagramOf("flow-column"),
});

/**
 * @hime5 site.landing.acts.flow.wide-chips
 * @stability experimental
 */
export const wideChips = act({
  clock: scrolled({ screens: 1 }),
  stage: { width: { least: 608, most: 704 }, height: { least: 194, most: 226 } },
  still: 0,
  view: chipsOf("flow-row"),
});

/**
 * @hime5 site.landing.acts.flow.tall-chips
 * @stability experimental
 */
export const tallChips = act({
  clock: scrolled({ screens: 1 }),
  stage: { width: { least: 240, most: 640 }, height: { least: 562, most: 750 } },
  still: 0,
  view: chipsOf("flow-column"),
});
