import { verbatim } from "@r_masseater/plover";
import { Badge, Cluster, Code, Icon, List, Surface, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ArrowRight } from "lucide";

import { Chatter, EmbedStack, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS, MIRU } from "#/landing/members.ts";

/** @hime5 site.landing.chapters.features.time */
const TIME = "今日 21:02";
/** @hime5 site.landing.chapters.features.worry */
const WORRY = "運営チャンネルの話まで出てきたらどうしようって思ってた";
/** @hime5 site.landing.chapters.features.allowed */
const ALLOWED = ["検索", "閲覧"] as const;
/** @hime5 site.landing.chapters.features.refused */
const REFUSED = ["投稿", "削除", "編集"] as const;
/** @hime5 site.landing.chapters.features.readable */
const READABLE = ["# ざつだん", "# げーむ部"] as const;
/** @hime5 site.landing.chapters.features.ciphers */
const CIPHERS = [
  { before: "カレー焦がさない", after: "q7Vb2…Xe9=" },
  { before: "ミルを外す", after: "ぜんぶ削除" },
] as const;

const operations = (html: Html.H<never>): View.Content<never> =>
  Cluster(html.ul, { gap: "sm", align: "center" }).children(
    ...pipe(
      ALLOWED,
      Arr.map((name) =>
        Badge(Text(html.li, { size: "sm" }), { tone: "accent", shape: "chip" }).children(
          verbatim(name),
        ),
      ),
    ),
    ...pipe(
      REFUSED,
      Arr.map((name) =>
        Badge(html.li, { tone: "card", shape: "chip" }).children(
          Text(html.span, { size: "sm", struck: true, tone: "muted" }).children(verbatim(name)),
        ),
      ),
    ),
  );

const channels = (html: Html.H<never>): View.Content<never> => {
  const row = (
    item: ReturnType<typeof html.li.attr>,
    name: string,
    mark: string,
  ): View.Content<never> =>
    Cluster(Text(item, { size: "sm", bold: true }), { justify: "between" }).children(
      html.span.children(verbatim(name)),
      html.span.children(verbatim(mark)),
    );
  return List(html.ul, { gap: "xs" }).children(
    ...pipe(
      READABLE,
      Arr.map((name) =>
        row(Surface(html.li, { tone: "accent", flat: true, padding: "xs" }), name, "◎"),
      ),
    ),
    row(Surface(html.li, { flat: true, padding: "xs" }), "# 運営だけ", "×"),
  );
};

const ciphers = (html: Html.H<never>): View.Content<never> =>
  List(html.ul, { gap: "sm" }).children(
    ...pipe(
      CIPHERS,
      Arr.map(({ before, after }) =>
        Cluster(Text(html.li, { size: "sm", bold: true }), { gap: "sm", align: "center" }).children(
          html.span.children(verbatim(before)),
          Icon(html, { node: ArrowRight }),
          Code(html.code, { tone: "rail" }).children(verbatim(after)),
        ),
      ),
    ),
  );

const promises = (html: Html.H<never>): View.Content<never> =>
  EmbedStack(html, "ul", [
    { tone: "lavenderDeep", title: "書きこまない", body: operations(html) },
    { tone: "success", title: "あなたが読めるチャンネルだけ", body: channels(html) },
    { tone: "pinkDeep", title: "本文は暗号化", body: ciphers(html) },
  ]);

/** @stability experimental */
export const featuresChapter = (html: Html.H<never>): View.Content<never> =>
  ChapterSection(html, { id: "features" }, [
    OpeningPost(html, {
      time: TIME,
      post: { guide: [], lines: ["ミルは見ていいとこしか見ないよ！"] },
      figure: [promises(html)],
      reactions: [
        { emoji: "👀", count: "3" },
        { emoji: "✅", count: "2", mine: true },
      ],
    }),
    ...Chatter(html, TIME, [
      { author: MEMBERS.yui, text: WORRY, reactions: [] },
      {
        author: MIRU,
        text: "出てこないよ！あなたが読めるチャンネルだけ見るね",
        reply: { author: MEMBERS.yui, text: WORRY },
        reactions: [{ emoji: "🙆", count: "3" }],
      },
      {
        author: MEMBERS.tanaka,
        text: "書きこまないなら、うちの鯖でも入れやすいな",
        reactions: [{ emoji: "👍", count: "4" }],
      },
    ]),
  ]);
