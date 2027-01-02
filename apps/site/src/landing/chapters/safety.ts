import { verbatim } from "@r_masseater/plover";
import { Badge, ChatAttachment, Cluster, Grid, Stack, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { Chatter, EventLine, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS } from "#/landing/members.ts";

/** @hime5 site.landing.chapters.safety.time */
const TIME = "今日 21:04";

/** @hime5 site.landing.chapters.safety.specs */
const SPECS = [
  { label: "Discord への操作", tags: ["読み取りのみ"], tone: "accent", detail: "" },
  { label: "見える範囲", tags: ["ロール", "チャンネル権限"], tone: "accent", detail: "" },
  { label: "メッセージ本文", tags: ["暗号化"], tone: "pink", detail: "" },
  {
    label: "ログイン",
    tags: ["Discord OAuth"],
    tone: "accent",
    detail: "メールアドレスは集めません",
  },
  { label: "ミルを外したとき", tags: ["すぐ削除"], tone: "pink", detail: "" },
  {
    label: "ソースコード",
    tags: ["公開"],
    tone: "accent",
    detail: "自分の Cloudflare で同じものを動かせます",
  },
] as const;

const specOf =
  (html: Html.H<never>) =>
  ({ label, tags, tone, detail }: (typeof SPECS)[number]): View.Content<never> => {
    const badges = pipe(
      tags,
      Arr.map((tag) => Badge(html.span, { tone, shape: "square" }).children(verbatim(tag))),
    );
    return Stack(Text(html.div, { size: "sm" }), { gap: "xs" }).children(
      Text(html.dt, { bold: true }).children(verbatim(label)),
      Cluster(html.dd, { gap: "xs", align: "center" }).children(...badges, verbatim(detail)),
    );
  };

const specs = (html: Html.H<never>): View.Content<never> => {
  const rows = pipe(SPECS, Arr.map(specOf(html)));
  const grid = Grid(html.dl, { min: "sm", gap: "md" });
  return ChatAttachment(html.div, { tone: "lavenderDeep" }).children(grid.children(...rows));
};

/** @stability experimental */
export const safetyChapter = (html: Html.H<never>): View.Content<never> =>
  ChapterSection(html, { id: "safety" }, [
    OpeningPost(html, {
      time: TIME,
      post: { guide: ["安心してね！"], lines: ["大事な思い出だから", "ていねいに預かるよ"] },
      figure: [specs(html)],
      reactions: [],
    }),
    ...Chatter(html, TIME, [
      {
        author: MEMBERS.tanaka,
        text: "暗号化してあるなら、安心して入れられる",
        reactions: [{ emoji: "🔒", count: "3" }],
      },
      {
        author: MEMBERS.yui,
        text: "ミルを外したら全部消えるのもいいね",
        reactions: [{ emoji: "👍", count: "2", mine: true }],
      },
    ]),
    EventLine(html, {
      kind: "pin",
      actor: MEMBERS.miho,
      text: "がメッセージをこのチャンネルにピン留めしました。",
      time: TIME,
    }),
  ]);
