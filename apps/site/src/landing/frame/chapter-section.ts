import { ChapterPane, ShownWith, Stack, Sticky } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { CHANNELS, story } from "#/landing/channels.ts";
import type { Chapter } from "#/landing/channels.ts";
import type { Drawing } from "#/ui/index.ts";

import { channelHeader } from "./channel-header.ts";

/**
 * @hime5 site.landing.frame.chapter-section.pane
 * @stability experimental
 */
export type Pane = ReturnType<Html.H<never>["div"]["attr"]>;

/** @hime5 site.landing.frame.chapter-section.section */
type Section = Readonly<{ id: Chapter; pane?: Pane }>;

/** @stability experimental */
export const ChapterSection = <Needs = never>(
  html: Drawing<never>,
  { id, pane = ChapterPane(html.div) }: Section,
  children: readonly View.Content<never, Needs>[],
): View.Content<never, Needs> => {
  const still = ShownWith(Sticky(html.div, { offset: "none" }), "still");
  const body = Stack(html.div, { gap: "none" }).children(...children);
  const header = still.children(channelHeader(html, CHANNELS[id]));
  return story.Chapter(html.section, id).children(pane.children(header, body));
};
