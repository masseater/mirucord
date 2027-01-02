import { verbatim } from "@r_masseater/plover";
import { Icon, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe, Record } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { IconNode } from "lucide";

import type { SettingsChannel } from "#/contract/index.ts";

/** @hime5 site.landing.chat.channel-icon.hash */
const HASH = "#";

/** @hime5 site.landing.chat.channel-icon.paths */
const PATHS: Readonly<Record<Exclude<SettingsChannel["kind"], "text">, readonly string[]>> = {
  announcement: ["M4 10v4h3l7 4V6l-7 4z", "M17.5 9.5a3.5 3.5 0 0 1 0 5"],
  voice: ["M4 9v6h4l5 4V5L8 9z", "M16 9a4 4 0 0 1 0 6", "M18.5 6.5a7.5 7.5 0 0 1 0 11"],
  stage: [
    "M10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
    "M7.8 7.8a6 6 0 0 0 0 8.4",
    "M16.2 7.8a6 6 0 0 1 0 8.4",
  ],
  forum: ["M4 5h16v11H10l-5 4v-4H4z", "M9 9h6M9 12h4"],
};

/** @hime5 site.landing.chat.channel-icon.sizes */
const SIZES = {
  badge: { icon: "sm", hash: "sm" },
  row: { icon: "md", hash: "lg" },
  header: { icon: "lg", hash: "xl" },
} as const;

/** @stability experimental */
export const ChannelIcon = (
  html: Html.H<never>,
  { kind, spot }: Readonly<{ kind: SettingsChannel["kind"]; spot: keyof typeof SIZES }>,
): View.Content<never> => {
  if (kind === "text") {
    return Text(html.span, { size: SIZES[spot].hash })
      .attr("aria-hidden", "true")
      .children(verbatim(HASH));
  }
  const node = pipe(
    PATHS[kind],
    Arr.map((path): IconNode[number] => ["path", Record.singleton("d", path)]),
  );
  return Icon(html, { node, size: SIZES[spot].icon });
};
