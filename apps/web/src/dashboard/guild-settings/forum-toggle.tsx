import type { ReactNode } from "react";

import { ChannelLabel, IngestPill, countFormat } from "#/dashboard/core";
import type { SettingsChannel } from "#/dashboard/core/index.server";

import { ForumDisclosureButton } from "./forum-disclosure-button.tsx";
import { ForumPostPanel } from "./forum-post-panel.tsx";

/** @hime5 web.features.dashboard.guild-settings.ui.forum-toggle.posts */
const POSTS = "投稿";
/** @hime5 web.features.dashboard.guild-settings.ui.forum-toggle.unit */
const UNIT = "件";

export type ForumChannel = Extract<SettingsChannel, Readonly<{ kind: "forum" }>>;

export const ForumToggle = ({
  guildId,
  channel,
}: Readonly<{ guildId: string; channel: ForumChannel }>): ReactNode => (
  <>
    <ForumDisclosureButton
      channelId={channel.id}
      className="hover:text-dc-bright flex cursor-pointer flex-wrap items-baseline gap-x-2 text-left"
    >
      <ChannelLabel channel={channel} />
      <span className="text-dc-muted text-sm">
        {POSTS} {countFormat.format(channel.posts)} {UNIT}
      </span>
    </ForumDisclosureButton>
    <IngestPill ingest={channel.ingest} />
    <ForumPostPanel guildId={guildId} channelId={channel.id} />
  </>
);
