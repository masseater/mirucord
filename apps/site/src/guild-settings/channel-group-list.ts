import { verbatim } from "@r_masseater/plover";
import { Heading, List, Stack } from "@r_masseater/plover/ui";
import { Array as Arr, String as Str, pipe } from "effect";

import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { groupByCategory } from "./channel-groups.ts";
import type { ChannelGroup } from "./channel-groups.ts";

type GroupList<Msg> = Readonly<{
  settings: GuildSettings;
  channels: readonly SettingsChannel[];
  row: (channel: SettingsChannel) => Drawn<Msg>;
}>;

const headingOf = <Msg>(html: Drawing<Msg>, { name }: ChannelGroup): readonly Drawn<Msg>[] =>
  pipe(
    [name],
    Arr.filter(Str.isNonEmpty),
    Arr.map((shown) =>
      Heading(html, { level: 3, size: "sm" }).attr("translate", "no").children(verbatim(shown)),
    ),
  );

/** @stability experimental */
export const channelGroupList = <Msg>(
  html: Drawing<Msg>,
  { settings, channels, row }: GroupList<Msg>,
): readonly Drawn<Msg>[] =>
  pipe(
    groupByCategory(settings, channels),
    Arr.map((group) => {
      const rows = pipe(
        group.channels,
        Arr.map((channel) => html.li.children(row(channel))),
      );
      return Stack(html.div, { gap: "xs" }).children(
        ...headingOf(html, group),
        List(html.ul, { gap: "sm", divided: true }).children(...rows),
      );
    }),
  );
