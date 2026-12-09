import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { Closing } from "#/features/home/faq/closing";
import { FaqPair } from "#/features/home/faq/faq-pair";
import { MEMBERS, SETUP_PROMPT, memberAuthor } from "#/shared/chat-scene";
import { FREE_GUILD_LIMIT, MASCOT_NAME } from "#/shared/config";

/** @hime5 web.features.home.faq.faq-thread.new */
const NEW = "新着";

/** @hime5 web.features.home.faq.faq-thread.questions */
const QUESTIONS = [
  {
    time: "今日 21:06",
    reply: { author: memberAuthor(MEMBERS.yui), text: "ねえ、これってお金かかるの？" },
    answer: `かからないよ！いまは無料なんだ。ただ、入れるのは先着 ${FREE_GUILD_LIMIT} サーバーまでだよ。`,
    reactions: [{ emoji: "🎉", count: 5, by: "others" }],
  },
  {
    time: "今日 21:07",
    reply: {
      author: memberAuthor(MEMBERS.kenta),
      text: `で、${MASCOT_NAME}にはどこから聞けばいいの？`,
    },
    answer: "Claude みたいに MCP に対応した AI アプリから呼んでね！手元の AI にこう送ってみて！",
    copy: SETUP_PROMPT,
    reactions: [{ emoji: "👀", count: 2, by: "others" }],
  },
  {
    time: "今日 21:08",
    reply: {
      author: memberAuthor(MEMBERS.miho),
      text: "わたし管理者じゃないんだけど、使えるのかな？",
    },
    answer:
      "使えるよ！サーバーの管理権限がいるのは、最初に招待するときだけなんだ。そのあとはみんな、自分が読めるチャンネルの中だけさがせるよ。",
    reactions: [{ emoji: "🙏", count: 3, by: "me" }],
  },
  {
    time: "今日 21:09",
    reply: { author: memberAuthor(MEMBERS.yui), text: "DM まで読まれちゃったりしない？" },
    answer: `読まないよ！${MASCOT_NAME}が読むのはサーバーのチャンネルとスレッドだけなんだ。`,
    reactions: [{ emoji: "🙆", count: 3, by: "others" }],
  },
  {
    time: "今日 21:10",
    reply: { author: memberAuthor(MEMBERS.tanaka), text: "運営の人って、俺らの会話読めたりする？" },
    answer: "読めないよ！本文は暗号化してしまってあるから、運営さんにも中身は見えないんだ。",
    reactions: [
      { emoji: "🔒", count: 4, by: "others" },
      { emoji: "👍", count: 2, by: "me" },
    ],
  },
  {
    time: "今日 21:11",
    reply: { author: memberAuthor(MEMBERS.kenta), text: `${MASCOT_NAME}に話しかけても良い？` },
    answer: `ごめんね！Discord の中で話しかけてもらっても、${MASCOT_NAME}はお返事できないんだ。Claude みたいに MCP に対応した AI アプリから聞いてね！`,
    reactions: [{ emoji: "🥲", count: 2, by: "others" }],
  },
] as const;

export const FaqThread = (): ReactNode => (
  <>
    <div className="text-dc-new mx-4 mt-4 flex items-center text-xs font-bold">
      <hr className="border-dc-new grow" />
      <span className="bg-dc-new text-dc-bright rounded-sm px-1">{NEW}</span>
    </div>
    {pipe(
      QUESTIONS,
      Array.map((item) => <FaqPair key={item.reply.text} question={item} />),
    )}
    <Closing />
  </>
);
