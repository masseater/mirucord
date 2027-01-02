import { verbatim } from "@r_masseater/plover";
import {
  Badge,
  ChatAside,
  ChatBubble,
  ChatDots,
  Cluster,
  Cue,
  Highlight,
  Image,
  Layers,
  Link,
  Stack,
  Surface,
  SurfaceBar,
  Text,
  Act,
} from "@r_masseater/plover/ui";
import { MASCOT_NAME, SERVICE_NAME } from "@repo/shared-util-site";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import claude from "#/brand/claude.svg";
import { wiggling } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";

import { MEMORY_ID } from "./memory.ts";

/** @hime5 site.landing.chapters.answer-window.label */
const LABEL = verbatim("AI の画面");
/** @hime5 site.landing.chapters.answer-window.app */
const APP = { icon: claude, size: 16, name: "Claude" };
/** @hime5 site.landing.chapters.answer-window.question */
const QUESTION = "去年のキャンプでカレー焦がしたの誰だっけ？";
/** @hime5 site.landing.chapters.answer-window.done */
const DONE = "✓";
/** @hime5 site.landing.chapters.answer-window.searching */
const SEARCHING = story.held("top", { from: 0.77, to: 0.85 });
/** @hime5 site.landing.chapters.answer-window.answering */
const ANSWERING = story.held("top", { from: 0.85, to: 1 });

const bar = (html: Html.H<never>): View.Content<never> => {
  const { icon, size, name } = APP;
  const badge = Badge(Text(html.span, { mono: true, size: "xs" }), { tone: "lavender" });
  return SurfaceBar(html.p, { tone: "cream" }).children(
    Image(html, { src: icon, alt: verbatim(""), width: size, height: size }),
    verbatim(name),
    badge.children(verbatim(SERVICE_NAME)),
  );
};

const status = (html: Html.H<never>): View.Content<never> => {
  const line = Text(html.span, { size: "xs", bold: true });
  const row = Cluster(line, { gap: "sm", align: "center", nowrap: true });
  const searching = Cue(row, { during: SEARCHING, effect: "fade-out" })
    .attr("aria-hidden", "true")
    .children(Act(html.span, wiggling), verbatim(`${MASCOT_NAME}がさがしてるよ`), ChatDots(html));
  const done = Badge(html.span, { tone: "success", shape: "round" }).attr("aria-hidden", "true");
  const found = Cue(row, { during: ANSWERING, effect: "fade-in" }).children(
    done.children(verbatim(DONE)),
    verbatim(`${MASCOT_NAME}が見つけてきたよ`),
  );
  return Layers(html.p).children(searching, found);
};

const answer = (html: Html.H<never>): View.Content<never> =>
  Cue(Text(html.p, { size: "sm", bold: true }), {
    during: ANSWERING,
    effect: "fade-in",
  }).children(
    verbatim("たなかさんです。その夜に「"),
    Highlight(html.span, { tone: "warning", marker: true }).children(
      verbatim("次こそカレー焦がさない"),
    ),
    verbatim("」と誓っていました。"),
  );

const sources = (html: Html.H<never>): View.Content<never> => {
  const source = Badge(html.span, { tone: "sky", shape: "edged" });
  const place = source.children(verbatim("#ざつだん 22:14"));
  const link = Link(html, { href: `#${MEMORY_ID}`, quiet: true });
  const found = Badge(html.span, { tone: "success", shape: "pill" });
  return Cue(Cluster(html.p, { gap: "sm" }), { during: ANSWERING, effect: "fade-in" }).children(
    link.children(place),
    found.children(verbatim("思い出を 4 件みつけたよ")),
  );
};

/** @stability experimental */
export const answerWindow = (html: Html.H<never>): View.Content<never> => {
  const asked = ChatBubble(html.p, { tone: "lavender", side: "end" }).children(verbatim(QUESTION));
  const screen = Surface(html.div, {
    tone: "milk",
    flat: true,
    padding: "none",
    gap: "none",
  }).children(
    bar(html),
    Stack(html.div, { gap: "md", padding: "md" }).children(
      asked,
      status(html),
      answer(html),
      sources(html),
    ),
  );
  return ChatAside(html.aside).attr("aria-label", LABEL).children(screen);
};
