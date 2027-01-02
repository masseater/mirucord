import { verbatim } from "@r_masseater/plover";
import { BottomBar, ChatComposer, ChatDots, ChatTyping, Cue, Text } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { story } from "#/landing/channels.ts";
import { MEMBERS } from "#/landing/members.ts";

import { channelLayers } from "./channel-header.ts";

/** @hime5 site.landing.frame.composer.plus */
const PLUS = "+";
/** @hime5 site.landing.frame.composer.typing */
const TYPING = "が入力中…";

const hintOf = (name: string): string => `#${name} へメッセージを送信`;

/** @stability experimental */
export const composer = (html: Html.H<never>): View.Content<never> => {
  const hint = channelLayers(html, ({ name }) =>
    Text(html.span, { truncate: true }).children(verbatim(hintOf(name))),
  );
  const typing = Cue(ChatTyping(html.p), { during: story.reading("top"), effect: "shown" });
  const typer = Text(html.span, { bold: true }).children(verbatim(MEMBERS.yui.name));
  const plus = html.span.children(verbatim(PLUS));
  const suffix = html.span.children(verbatim(TYPING));
  return BottomBar(html.div)
    .attr("aria-hidden", "true")
    .children(
      ChatComposer(html.div).children(plus, hint),
      typing.children(ChatDots(html), typer, suffix),
    );
};
