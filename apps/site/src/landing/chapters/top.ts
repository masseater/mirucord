import { verbatim } from "@r_masseater/plover";
import {
  Act,
  ChatAvatar,
  ChatDivider,
  ChatWelcome,
  Grid,
  Heading,
  Stack,
  Text,
} from "@r_masseater/plover/ui";
import { MASCOT_NAME } from "@repo/shared-util-site";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { floating } from "#/landing/acts/index.ts";
import { ActionLinks, linesOf } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";

import { answerWindow } from "./answer-window.ts";
import { campTalk } from "./camp-talk.ts";

/** @hime5 site.landing.chapters.top.how */
const HOW = { target: { href: "#how" }, label: "しくみを見る" } as const;
/** @hime5 site.landing.chapters.top.date */
const DATE = "2024年8月12日";
const welcome = (html: Html.H<never>): View.Content<never> => {
  const promise = Text(html.span, { tone: "lavenderDeep" });
  const words = Stack(html.span, { gap: "none" }).children(
    ...linesOf(html, ["みんなの思い出を"]),
    promise.children(verbatim(`${MASCOT_NAME}と見つけよう`)),
  );
  return ChatWelcome(html.div).children(
    ChatAvatar(html.span, { tone: "lavender", size: "xl" }).children(Act(html.span, floating)),
    Heading(html, { level: 1, lead: true }).children(words),
    ActionLinks(html, { size: "lg", ...HOW }),
  );
};

/** @stability experimental */
export const topChapter = (html: Html.H<never>): View.Content<never> =>
  ChapterSection(html, { id: "top" }, [
    welcome(html),
    ChatDivider(html.div).children(verbatim(DATE)),
    Grid(html.div, { min: "xl", gap: "none", align: "center" }).children(
      campTalk(html),
      answerWindow(html),
    ),
  ]);
