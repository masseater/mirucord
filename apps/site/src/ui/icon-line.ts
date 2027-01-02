import { Cluster, Icon, Text } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import {
  Check,
  CircleAlert,
  Crown,
  Eye,
  EyeOff,
  Hourglass,
  MessageSquare,
  TriangleAlert,
} from "lucide";

import type { Label } from "./view.ts";

/** @hime5 site.ui.icon-line.icons */
const ICONS = {
  alert: CircleAlert,
  warning: TriangleAlert,
  busy: Hourglass,
  done: Check,
  admin: Crown,
  visible: Eye,
  hidden: EyeOff,
  message: MessageSquare,
} as const;

/** @stability experimental */
export type IconName = keyof typeof ICONS;

/** @stability experimental */
export const IconLine = <Msg>(
  html: Html.H<Msg>,
  { icon, text, quiet }: Readonly<{ icon: IconName; text: Label; quiet?: boolean }>,
): View.Content<Msg> =>
  Cluster(Text(html.p, { size: "sm", quiet }), {
    gap: "xs",
    align: "center",
    nowrap: true,
  }).children(Icon(html, { node: ICONS[icon], size: "sm" }), html.span.children(text));
