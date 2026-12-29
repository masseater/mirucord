import { verbatim } from "@r_masseater/plover";
import {
  ChapterBar,
  ChatHeader,
  ChatTopic,
  Cue,
  Layers,
  Text,
  Visible,
} from "@r_masseater/plover/ui";
import { Array as Arr, Record as Rec, pipe } from "effect";

import { CHANNELS, TOP_TOPIC, story } from "#/landing/channels.ts";
import type { Channel } from "#/landing/channels.ts";
import { ChannelIcon } from "#/landing/chat/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

/** @hime5 site.landing.frame.channel-header.top */
const TOP = "top";

/** @stability experimental */
export const channelHeader = (html: Drawing<never>, { id, kind, name }: Channel): Shown<never> => {
  const topic = Visible(ChatTopic(html.span), { from: "sm" }).children(verbatim(TOP_TOPIC));
  return ChatHeader(html.div).children(
    Text(html.span, { tone: "muted" }).children(ChannelIcon(html, { kind, spot: "header" })),
    Text(html.span, { bold: true }).children(verbatim(name)),
    ...Arr.filter([topic], () => id === TOP),
  );
};

/** @stability experimental */
export const channelLayers = (
  html: Drawing<never>,
  view: (channel: Channel) => Shown<never>,
): Shown<never> =>
  Layers(html.div).children(
    ...pipe(
      Rec.values(CHANNELS),
      Arr.map((channel) =>
        Cue(html.div, {
          during: story.reading(channel.id),
          effect: "shown",
          still: channel.id === TOP,
        }).children(view(channel)),
      ),
    ),
  );

/** @stability experimental */
export const headerBar = (html: Drawing<never>): Shown<never> =>
  ChapterBar(html.div).children(channelLayers(html, (channel) => channelHeader(html, channel)));
