import { Array as Arr, pipe } from "effect";

import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";

/** @hime5 site.guild-settings.channel-groups.channel-group */
export type ChannelGroup = Readonly<{
  id: string;
  name: string;
  channels: readonly SettingsChannel[];
}>;

/** @hime5 site.guild-settings.channel-groups.uncategorized */
const UNCATEGORIZED = { id: "", name: "" } as const;

export const groupByCategory = (
  { categories }: Pick<GuildSettings, "categories">,
  channels: readonly SettingsChannel[],
): readonly ChannelGroup[] =>
  pipe(
    [UNCATEGORIZED, ...categories],
    Arr.map(({ id, name }) => ({
      id,
      name,
      channels: pipe(
        channels,
        Arr.filter(({ categoryId }) => categoryId === id),
      ),
    })),
    Arr.filter((group) => Arr.isReadonlyArrayNonEmpty(group.channels)),
  );
