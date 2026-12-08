import type { ReactNode } from "react";

import { ForumToggle } from "#/features/dashboard/guild-settings/ui/forum-toggle";
import { PurgeChannelButton } from "#/features/dashboard/guild-settings/ui/purge-channel-button";
import { ChannelLabel, IngestPill } from "#/shared/dashboard";
import type { SettingsChannel } from "#/shared/dashboard/index.server";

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
