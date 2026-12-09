import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { groupByCategory } from "#/features/dashboard/guild-settings/model/channel-groups";
import { ForumPillToggle } from "#/features/dashboard/guild-settings/ui/forum-pill-toggle";
import { ForumPostPanel } from "#/features/dashboard/guild-settings/ui/forum-post-panel";
import { CategoryHeading, ChannelLabel, Pill } from "#/shared/dashboard";
import type { GuildSettings, SettingsChannel } from "#/shared/dashboard/index.server";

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
