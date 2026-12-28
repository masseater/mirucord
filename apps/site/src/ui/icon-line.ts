import { Cluster, Icon, Text } from "@r_masseater/plover/ui";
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

import type { Drawing, Label, Shown } from "./view.ts";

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
  html: Drawing<Msg>,
  { icon, text, quiet }: Readonly<{ icon: IconName; text: Label; quiet?: boolean }>,
): Shown<Msg> =>
  Cluster(Text(html.p, { size: "sm", quiet }), {
    gap: "xs",
    align: "center",
    nowrap: true,
  }).children(Icon(html, { node: ICONS[icon], size: "sm" }), html.span.children(text));
