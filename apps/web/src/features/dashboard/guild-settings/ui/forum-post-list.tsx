import { useQuery } from "@tanstack/react-query";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { ForumPostRow } from "#/features/dashboard/guild-settings/ui/forum-post-row";
import {
  forumPostsNote,
  forumPostsViewOf,
} from "#/features/dashboard/guild-settings/ui/forum-posts-view";
import { forumPostsQuery } from "#/shared/dashboard";

export const ForumPostList = ({
  guildId,
  channelId,
}: Readonly<{ guildId: string; channelId: string }>): ReactNode => {
  const view = forumPostsViewOf(useQuery(forumPostsQuery({ guildId, channelId })));
  if (view.status !== "listed") {
    return (
      <p aria-live="polite" className="text-dc-muted text-sm font-bold">
        {forumPostsNote(view)}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {pipe(
        view.posts,
        Array.map((post) => <ForumPostRow key={post.id} post={post} />),
      )}
    </ul>
  );
};
