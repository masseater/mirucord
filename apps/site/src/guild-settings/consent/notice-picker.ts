import { Cluster, Heading, Stack } from "@r_masseater/plover/ui";
import { Array as Arr, Option, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { GuildSettings, SettingsChannel } from "#/contract/index.ts";
import { ChannelLabel } from "#/guild-parts/index.ts";
import { messages } from "#/guild-settings/messages.ts";
import { PickToggle } from "#/ui/index.ts";

import { ConsentMessage } from "./consent-answer.ts";
import type { ConsentMsg } from "./consent-answer.ts";
import { noticeChannels } from "./consent-draft.ts";

/** @hime5 site.guild-settings.notice-picker.heading-id */
const HEADING_ID = "notice-channel";

const chipOf =
  (html: Html.H<ConsentMsg>, picked: Option.Option<string>) =>
  (channel: SettingsChannel): View.Content<ConsentMsg> => {
    const { id: channelId } = channel;
    const label = ChannelLabel(html, channel);
    const pressed = pipe(picked, Option.contains(channelId));
    const onToggle = ConsentMessage.Picked({ channelId });
    return html.div.key(channelId).children(PickToggle(html, { pressed, onToggle, label }));
  };

/** @stability experimental */
export const noticePicker = (
  html: Html.H<ConsentMsg>,
  settings: GuildSettings,
  picked: Option.Option<string>,
): readonly View.Content<ConsentMsg>[] => {
  const chips = pipe(noticeChannels(settings), Arr.map(chipOf(html, picked)));
  const heading = Heading(html, { level: 3, size: "sm" }).attr("id", HEADING_ID);
  const group = html.div.attr("role", "group").attr("aria-labelledby", HEADING_ID);
  const picker = Stack(html.div, { gap: "sm" }).children(
    heading.children(messages.text("notice")),
    Cluster(group, { gap: "sm" }).children(...chips),
  );
  return Arr.filter([picker], () => Arr.isReadonlyArrayNonEmpty(chips));
};
