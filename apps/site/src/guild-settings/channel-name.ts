import type { SettingsChannel } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { ChannelLabel } from "#/guild-parts/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { ForumChannel } from "./forum-channel.ts";

/** @stability experimental */
export const channelName = <Msg>(
  html: Drawing<Msg>,
  guildId: string,
  channel: SettingsChannel,
): Drawn<Msg> => {
  if (channel.kind !== "forum") {
    return ChannelLabel(html, channel);
  }
  const { id: channelId, name, posts } = channel;
  return ForumChannel(html, { key: channelId, props: { guildId, channelId, name, posts } });
};
