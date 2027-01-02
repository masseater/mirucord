import { Array as Arr } from "effect";
import type { Html } from "effect/ui/html";

import type { GuildSettings } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { channelGroupList } from "#/guild-settings/channel-group-list.ts";
import { channelName } from "#/guild-settings/channel-name.ts";
import { messages } from "#/guild-settings/messages.ts";
import { IconLine } from "#/ui/index.ts";

import { readableChannels } from "./readable-channels.ts";

/** @stability experimental */
export const readableList = <Msg>(
  html: Html.H<Msg>,
  settings: GuildSettings,
): readonly Drawn<Msg>[] =>
  Arr.match(readableChannels(settings), {
    onEmpty: () => [IconLine(html, { icon: "hidden", text: messages.text("noReadable") })],
    onNonEmpty: (channels) =>
      channelGroupList(html, {
        settings,
        channels,
        row: (channel) => channelName(html, settings.id, channel),
      }),
  });
