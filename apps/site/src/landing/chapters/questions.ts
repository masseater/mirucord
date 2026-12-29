import { FREE_GUILD_LIMIT } from "@repo/shared-util-site";

import type { Reaction } from "#/landing/chat/index.ts";
import { MEMBERS } from "#/landing/members.ts";
import type { Author } from "#/landing/members.ts";

import { SETUP_PROMPT } from "./setup-prompt.ts";

/** @hime5 site.landing.chapters.questions.question */
export type Question = Readonly<{
  time: string;
  author: Author;
  text: string;
  answer: string;
  copy: readonly string[];
  reactions: readonly Reaction[];
}>;

/** @hime5 site.landing.chapters.questions.questions */
export const QUESTIONS: readonly Question[] = [
  {
    time: "今日 21:06",
    author: MEMBERS.yui,
    text: "ねえ、これってお金かかるの？",
    answer: `かからないよ！いまは無料なんだ。ただ、入れるのは先着 ${String(FREE_GUILD_LIMIT)} サーバーまでだよ。`,
    copy: [],
    reactions: [{ emoji: "🎉", count: "5" }],
  },
  {
    time: "今日 21:07",
    author: MEMBERS.kenta,
    text: "で、ミルにはどこから聞けばいいの？",
    answer: "Claude みたいに MCP に対応した AI アプリから呼んでね！手元の AI にこう送ってみて！",
    copy: [SETUP_PROMPT],
    reactions: [{ emoji: "👀", count: "2" }],
  },
  {
    time: "今日 21:08",
    author: MEMBERS.miho,
    text: "わたし管理者じゃないんだけど、使えるのかな？",
    answer:
      "使えるよ！サーバーの管理権限がいるのは、最初に招待するときだけなんだ。そのあとはみんな、自分が読めるチャンネルの中だけさがせるよ。",
    copy: [],
    reactions: [{ emoji: "🙏", count: "3", mine: true }],
  },
  {
    time: "今日 21:09",
    author: MEMBERS.yui,
    text: "DM まで読まれちゃったりしない？",
    answer: "読まないよ！ミルが読むのはサーバーのチャンネルとスレッドだけなんだ。",
    copy: [],
    reactions: [{ emoji: "🙆", count: "3" }],
  },
  {
    time: "今日 21:10",
    author: MEMBERS.tanaka,
    text: "運営の人って、俺らの会話読めたりする？",
    answer: "読めないよ！本文は暗号化してしまってあるから、運営さんにも中身は見えないんだ。",
    copy: [],
    reactions: [
      { emoji: "🔒", count: "4" },
      { emoji: "👍", count: "2", mine: true },
    ],
  },
  {
    time: "今日 21:11",
    author: MEMBERS.kenta,
    text: "ミルに話しかけても良い？",
    answer:
      "ごめんね！Discord の中で話しかけてもらっても、ミルはお返事できないんだ。Claude みたいに MCP に対応した AI アプリから聞いてね！",
    copy: [],
    reactions: [{ emoji: "🥲", count: "2" }],
  },
];
