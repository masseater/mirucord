import type { ReactNode } from "react";

import { ForumChevron } from "#/dashboard/core";

import { forumPostsId, useForumDisclosure } from "./forum-disclosure.ts";

export const ForumDisclosureButton = ({
  channelId,
  className,
  children,
}: Readonly<{ channelId: string; className: string; children: ReactNode }>): ReactNode => {
  const { disclosure, toggle } = useForumDisclosure(channelId);
  return (
    <button
      type="button"
      aria-expanded={disclosure.status === "open"}
      aria-controls={forumPostsId(channelId)}
      onClick={toggle}
      className={className}
    >
      <ForumChevron open={disclosure.status === "open"} />
      {children}
    </button>
  );
};
