import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { Chatter, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS, MIRU } from "#/landing/members.ts";

import { campThread } from "./camp-thread.ts";
import { scattered } from "./scattered.ts";
import { showpiecePane, showpieces } from "./showpieces.ts";

/** @hime5 site.landing.chapters.why.time */
const TIME = "今日 21:00";
/** @hime5 site.landing.chapters.why.guide */
const GUIDE = "あの話どこだっけ…？";

/** @stability experimental */
export const whyChapter = (html: Html.H<never>): View.Content<never> => {
  const pane = showpiecePane(html);
  return ChapterSection(html, { id: "why", pane }, [
    OpeningPost(html, {
      time: TIME,
      author: MEMBERS.yui,
      post: { guide: [GUIDE], lines: ["楽しかった会話も", "あちこちに散らばっちゃう"] },
      figure: [],
      reactions: [],
    }),
    ...Chatter(html, TIME, [
      {
        author: MIRU,
        text: "まかせて！ミルがさがしてくるね",
        reply: { author: MEMBERS.yui, text: GUIDE },
        reactions: [{ emoji: "🙏", count: "3" }],
      },
    ]),
    campThread(html),
    scattered(html),
    ...showpieces(html),
  ]);
};
