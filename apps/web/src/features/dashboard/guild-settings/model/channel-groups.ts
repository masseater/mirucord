import { Array, Function, pipe } from "effect";

import type { GuildSettings, SettingsChannel } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.model.channel-groups.data-first-arity */
const DATA_FIRST_ARITY = 2;

/** @hime5 web.features.dashboard.guild-settings.model.channel-groups.channel-group */
export type ChannelGroup = Readonly<{
  id: string;
  name: string;
  channels: readonly SettingsChannel[];
}>;

/** @hime5 web.features.dashboard.guild-settings.model.channel-groups.uncategorized */
const UNCATEGORIZED = { id: "", name: "" } as const;

const groupByCategoryDataFirst = (
  settings: GuildSettings,
  channels: readonly SettingsChannel[],
): readonly ChannelGroup[] =>
  pipe(
    [UNCATEGORIZED, ...settings.categories],
    Array.map(({ id, name }) => ({
      id,
      name,
      channels: pipe(
        channels,
        Array.filter(({ categoryId }) => categoryId === id),
      ),
    })),
    Array.filter((group) => Array.isReadonlyArrayNonEmpty(group.channels)),
  );

export const groupByCategory: {
  (channels: readonly SettingsChannel[]): (settings: GuildSettings) => readonly ChannelGroup[];
  (settings: GuildSettings, channels: readonly SettingsChannel[]): readonly ChannelGroup[];
} = Function.dual(DATA_FIRST_ARITY, groupByCategoryDataFirst);
