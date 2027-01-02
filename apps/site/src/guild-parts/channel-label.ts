import { verbatim } from "@r_masseater/plover";
import { Cluster, Icon, VisuallyHidden } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Hash, Megaphone, MessagesSquare, Radio, Volume2 } from "lucide";

import type { SettingsChannel } from "#/contract/index.ts";

import { messages } from "./messages.ts";

/** @hime5 site.guild-parts.channel-label.icon */
const ICON = {
  text: Hash,
  announcement: Megaphone,
  voice: Volume2,
  stage: Radio,
  forum: MessagesSquare,
} as const;

const kindOf = <Msg>(
  html: Html.H<Msg>,
  kind: SettingsChannel["kind"],
): readonly View.Content<Msg>[] => {
  if (kind === "text") {
    return [];
  }
  return [VisuallyHidden(html.span).children(messages.text(kind))];
};

/** @stability experimental */
export const ChannelLabel = <Msg>(
  html: Html.H<Msg>,
  { kind, name }: Pick<SettingsChannel, "kind" | "name">,
): View.Content<Msg> =>
  Cluster(html.span, { gap: "xs", align: "center", nowrap: true }).children(
    Icon(html, { node: ICON[kind], size: "sm" }),
    ...kindOf(html, kind),
    html.span.attr("translate", "no").children(verbatim(name)),
  );
