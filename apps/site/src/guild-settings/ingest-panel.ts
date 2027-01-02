import { Cluster, Text } from "@r_masseater/plover/ui";
import { Array as Arr } from "effect";

import { isChannelPaused } from "#/contract/index.ts";
import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { IngestBadge } from "#/guild-parts/index.ts";
import { Panel } from "#/ui/index.ts";
import type { Html } from "#/ui/index.ts";

import { channelGroupList } from "./channel-group-list.ts";
import { channelName } from "./channel-name.ts";
import { messages } from "./messages.ts";
import { PurgeNow } from "./purge-channel.ts";

const rowOf =
  (html: Html.H<never>, guildId: string) =>
  (channel: SettingsChannel): Drawn<never> => {
    const { id: channelId, name, ingest } = channel;
    const purge = PurgeNow(html, { key: channelId, props: { guildId, channelId, name } });
    const state = Cluster(html.div, { gap: "sm", align: "center" }).children(
      IngestBadge(html, ingest),
      ...Arr.filter([purge], () => isChannelPaused(channel)),
    );
    return Cluster(html.div, { gap: "sm", justify: "between", align: "center" }).children(
      channelName(html, guildId, channel),
      state,
    );
  };

/** @stability experimental */
export const ingestPanel = (html: Html.H<never>, settings: GuildSettings): Drawn<never> => {
  const { id: guildId, channels, ingest, storedMessages: count } = settings;
  const stored = Text(html.p, { bold: true }).children(messages.text("stored", { count }));
  const row = rowOf(html, guildId);
  return Panel(html, messages.text("ingest"), [
    Cluster(html.div, { gap: "sm", align: "center" }).children(IngestBadge(html, ingest), stored),
    ...channelGroupList(html, { settings, channels, row }),
  ]);
};
