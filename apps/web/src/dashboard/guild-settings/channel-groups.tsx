import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { CategoryHeading, ChannelLabel, Pill } from "#/dashboard/core";
import type { GuildSettings, SettingsChannel } from "#/dashboard/core/index.server";

import { groupByCategory } from "./channel-groups.ts";
import { ForumPillToggle } from "./forum-pill-toggle.tsx";
import { ForumPostPanel } from "./forum-post-panel.tsx";

/** @hime5 web.features.dashboard.guild-settings.ui.channel-groups.channel-list-props */
export type ChannelListProps = Readonly<{
  settings: GuildSettings;
  channels: readonly SettingsChannel[];
}>;

export const ChannelGroups = ({ settings, channels }: ChannelListProps): ReactNode =>
  pipe(
    groupByCategory(settings, channels),
    Array.map((group) => {
      const pills = pipe(
        group.channels,
        Array.map((channel) => {
          if (channel.kind === "forum") {
            return <ForumPillToggle key={channel.id} channel={channel} />;
          }
          return (
            <Pill key={channel.id} tone="bg-dc-active text-dc-text">
              <ChannelLabel channel={channel} />
            </Pill>
          );
        }),
      );
      const forums = pipe(
        group.channels,
        Array.filter(({ kind }) => kind === "forum"),
        Array.map((channel) => (
          <ForumPostPanel key={channel.id} guildId={settings.id} channelId={channel.id} />
        )),
      );
      return (
        <div key={group.id} className="flex flex-col gap-1">
          <CategoryHeading name={group.name} />
          <p className="flex flex-wrap gap-2">{pills}</p>
          {forums}
        </div>
      );
    }),
  );
