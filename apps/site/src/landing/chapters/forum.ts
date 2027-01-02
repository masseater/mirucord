import { verbatim } from "@r_masseater/plover";
import {
  Act,
  Badge,
  ChatAttachment,
  ChatPost,
  Cluster,
  Cue,
  Heading,
  List,
  Overlay,
  Text,
  VisuallyHidden,
} from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { reading } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import { AuthorName, Chatter, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS, MIRU } from "#/landing/members.ts";

/** @hime5 site.landing.chapters.forum.time */
const TIME = "今日 21:01";
/** @hime5 site.landing.chapters.forum.read */
const READ = "ミルがよんだよ";
/** @hime5 site.landing.chapters.forum.read-span */
const READ_SPAN = 0.08;
/** @hime5 site.landing.chapters.forum.recipe */
const RECIPE = "レシピのまとめもミルに聞けば一発じゃん";

/** @hime5 site.landing.chapters.forum.posts */
const POSTS = [
  {
    tags: ["⛺ キャンプ", "📌 決定"],
    title: "夏キャンプのしおり",
    member: MEMBERS.kenta,
    preview: "集合は駅に 9 時、テントは 2 つ持っていく",
    replies: "42",
    ago: "昨日",
    readAt: 0.25,
  },
  {
    tags: ["🍛 ごはん"],
    title: "キャンプ飯レシピまとめ",
    member: MEMBERS.miho,
    preview: "カレーは弱火でじっくり（たなか用）",
    replies: "18",
    ago: "3 日前",
    readAt: 0.5,
  },
  {
    tags: ["📷 写真", "❓ 質問"],
    title: "星空ってどう撮るの？",
    member: MEMBERS.yui,
    preview: "スマホでもいける？三脚いる？",
    replies: "9",
    ago: "1 週間前",
    readAt: 0.75,
  },
] as const;

type Post = (typeof POSTS)[number];

const repliesOf = (html: Html.H<never>, { replies, ago }: Post): View.Content<never> => {
  const count = Cluster(html.span, { gap: "xs" }).children(
    html.span.attr("aria-hidden", "true").children(verbatim("💬")),
    VisuallyHidden(html.span).children(verbatim("返信")),
    html.span.children(verbatim(replies)),
  );
  return Cluster(Text(html.p, { size: "xs", tone: "muted" }), { gap: "sm" }).children(
    count,
    html.span.children(verbatim(ago)),
  );
};

const postOf =
  (html: Html.H<never>) =>
  (post: Post): View.Content<never> => {
    const { tags, title, member, preview, readAt } = post;
    const during = story.held("forum", { from: readAt, to: readAt + READ_SPAN });
    const mark = Overlay(Badge(html.span, { tone: "lavenderDeep" }), { at: "top-end" });
    const read = Cue(mark, { during, effect: "pop-in" });
    const labels = pipe(
      tags,
      Arr.map((tag) => Badge(html.span, { tone: "accent", shape: "tag" }).children(verbatim(tag))),
    );
    const words = Text(html.span, { tone: "muted", truncate: true }).children(verbatim(preview));
    return ChatPost(html.li).children(
      Cluster(html.p, { gap: "xs" }).children(...labels),
      Heading(html, { level: 3, plain: true }).children(verbatim(title)),
      Cluster(Text(html.p, { size: "sm" }), { gap: "xs", nowrap: true }).children(
        AuthorName(html, member),
        words,
      ),
      repliesOf(html, post),
      read.attr("aria-hidden", "true").children(verbatim(READ)),
    );
  };

const posts = (html: Html.H<never>): View.Content<never> => {
  const rows = pipe(POSTS, Arr.map(postOf(html)));
  const list = List(html.ul, { gap: "sm" }).children(...rows);
  return ChatAttachment(html.div, { width: "lg" }).children(
    ChatAttachment(html.div, { width: "md" }).children(list),
    Act(html.div, reading, { during: story.held("forum", { from: 0, to: 1 }) }),
  );
};

/** @stability experimental */
export const forumChapter = (html: Html.H<never>): View.Content<never> =>
  ChapterSection(html, { id: "forum" }, [
    OpeningPost(html, {
      time: TIME,
      post: {
        guide: ["フォーラムもまかせてね！"],
        lines: ["フォーラムの投稿も", "ミルが返信まで読むよ"],
      },
      figure: [posts(html)],
      reactions: [],
    }),
    ...Chatter(html, TIME, [
      {
        author: MEMBERS.kenta,
        text: "しおりのスレ、返信 40 件こえてて追えてなかったから助かる",
        reactions: [{ emoji: "🙏", count: "2" }],
      },
      { author: MEMBERS.miho, text: RECIPE, reactions: [] },
      {
        author: MIRU,
        text: "まかせて！返信のおくのほうまで読むよ",
        reply: { author: MEMBERS.miho, text: RECIPE },
        reactions: [{ emoji: "💜", count: "3", mine: true }],
      },
    ]),
  ]);
