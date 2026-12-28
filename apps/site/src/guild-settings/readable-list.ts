import { Array as Arr } from "effect";

import type { GuildSettings } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { IconLine } from "#/ui/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { channelGroupList } from "./channel-group-list.ts";
import { channelName } from "./channel-name.ts";
import { readableChannels } from "./consent-draft.ts";
import { messages } from "./messages.ts";

/** @stability experimental */
export const readableList = <Msg>(
  html: Drawing<Msg>,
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
