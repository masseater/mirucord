import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { ForumPost } from "#/features/home/forum/forum-post";
import { Mascot } from "#/shared/brand";
import { MEMBERS } from "#/shared/chat-scene";

/** @hime5 web.features.home.forum.forum-posts.posts */
const POSTS = [
  {
    tags: [
      { emoji: "⛺", label: "キャンプ" },
      { emoji: "📌", label: "決定" },
    ],
    title: "夏キャンプのしおり",
    member: MEMBERS.kenta,
    preview: "集合は駅に 9 時、テントは 2 つ持っていく",
    replies: 42,
    ago: "昨日",
  },
  {
    tags: [{ emoji: "🍛", label: "ごはん" }],
    title: "キャンプ飯レシピまとめ",
    member: MEMBERS.miho,
    preview: "カレーは弱火でじっくり（たなか用）",
    replies: 18,
    ago: "3 日前",
  },
  {
    tags: [
      { emoji: "📷", label: "写真" },
      { emoji: "❓", label: "質問" },
    ],
    title: "星空ってどう撮るの？",
    member: MEMBERS.yui,
    preview: "スマホでもいける？三脚いる？",
    replies: 9,
    ago: "1 週間前",
  },
] as const;

export const ForumPosts = (): ReactNode => (
  <div className="relative mt-1 max-w-xl">
    <ul className="grid gap-2">
      {pipe(
        POSTS,
        Array.map((post) => (
          <ForumPost
            key={post.title}
            tags={post.tags}
            title={post.title}
            member={post.member}
            preview={post.preview}
            replies={post.replies}
            ago={post.ago}
          />
        )),
      )}
    </ul>
    <span aria-hidden="true" className="forum-track">
      <Mascot className="forum-miru size-14" />
    </span>
  </div>
);
