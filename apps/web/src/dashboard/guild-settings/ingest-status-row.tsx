import type { ReactNode } from "react";

import { ChannelLabel, IngestPill } from "#/dashboard/core";
import type { SettingsChannel } from "#/dashboard/core/index.server";

import { ForumToggle } from "./forum-toggle.tsx";
import { PurgeChannelButton } from "./purge-channel-button.tsx";

export const IngestStatusRow = ({
  guildId,
  channel,
}: Readonly<{ guildId: string; channel: SettingsChannel }>): ReactNode => (
  <li className="border-dc-line flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-dashed py-2 font-bold">
    {channel.kind === "forum" && <ForumToggle guildId={guildId} channel={channel} />}
    {channel.kind !== "forum" && (
      <>
        <ChannelLabel channel={channel} />
        <IngestPill ingest={channel.ingest} />
      </>
    )}
    {channel.ingest === "paused" && (
      <PurgeChannelButton guildId={guildId} channelId={channel.id} channelName={channel.name} />
    )}
  </li>
);
