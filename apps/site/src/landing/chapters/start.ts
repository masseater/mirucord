import type { View } from "effect/ui";

import type { ReadInvite } from "#/dashboard-api/index.ts";
import { Chatter, EventLine, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS, MIRU } from "#/landing/members.ts";
import type { Drawing } from "#/ui/index.ts";

import { startSteps } from "./start-steps.ts";

/** @hime5 site.landing.chapters.start.time */
const TIME = "今日 21:03";
/** @hime5 site.landing.chapters.start.registered */
const REGISTERED = "取り込みが終わったら使えた";

/** @stability experimental */
export const startChapter = (html: Drawing<never>): View.Content<never, ReadInvite> =>
  ChapterSection<ReadInvite>(html, { id: "start" }, [
    OpeningPost<ReadInvite>(html, {
      time: TIME,
      post: { guide: ["たった 3 つだよ！"], lines: ["3 ステップで", "使えるよ"] },
      figure: [startSteps(html)],
      reactions: [],
    }),
    ...Chatter(html, TIME, [
      { author: MEMBERS.miho, text: "招待するだけなら、わたしでもできそう", reactions: [] },
      { author: MEMBERS.kenta, text: REGISTERED, reactions: [{ emoji: "🎉", count: "3" }] },
      {
        author: MIRU,
        text: "やったね！なんでも聞いてね",
        reply: { author: MEMBERS.kenta, text: REGISTERED },
        reactions: [{ emoji: "💜", count: "2", mine: true }],
      },
    ]),
    EventLine(html, { kind: "join", actor: MIRU, text: "がサーバーに参加しました。", time: TIME }),
  ]);
