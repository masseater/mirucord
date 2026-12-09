import type { ReactNode } from "react";

import { IngestPill, countFormat } from "#/shared/dashboard";
import type { ForumPost } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.ui.forum-post-row.messages */
const MESSAGES = "メッセージ";
/** @hime5 web.features.dashboard.guild-settings.ui.forum-post-row.unit */
const UNIT = "件";
const UNCOUNTED: ReadonlySet<ForumPost["ingest"]> = new Set(["awaiting", "unreadable"]);

export const ForumPostRow = ({ post }: Readonly<{ post: ForumPost }>): ReactNode => (
  <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm font-bold">
    {post.name}
    <span className="flex flex-wrap items-center gap-2">
      {!UNCOUNTED.has(post.ingest) && (
        <span className="text-dc-muted">
          {MESSAGES} {countFormat.format(post.messages)} {UNIT}
        </span>
      )}
      {post.ingest !== "awaiting" && <IngestPill ingest={post.ingest} />}
    </span>
  </li>
);
