import { Array as Arr, pipe } from "effect";

import { isChannelReadable } from "#/contract/index.ts";
import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";

export const readableChannels = ({ channels }: GuildSettings): readonly SettingsChannel[] =>
  pipe(channels, Arr.filter(isChannelReadable));
