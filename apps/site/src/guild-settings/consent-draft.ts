import { isNoticeCandidate } from "@repo/dashboard-util-contract";
import { Array as Arr, Option, pipe } from "effect";

import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";

export const readableChannels = ({ channels }: GuildSettings): readonly SettingsChannel[] =>
  pipe(
    channels,
    Arr.filter(({ ingest }) => ingest !== "unreadable"),
  );

export const noticeChannels = ({ channels }: GuildSettings): readonly SettingsChannel[] =>
  pipe(channels, Arr.filter(isNoticeCandidate));

export const firstNoticeChannel = (settings: GuildSettings): Option.Option<string> =>
  Arr.head(noticeChannels(settings)).pipe(Option.map(({ id }) => id));
