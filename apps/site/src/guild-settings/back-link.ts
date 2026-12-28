import { Cluster, Icon, Link } from "@r_masseater/plover/ui";
import { DASHBOARD_PATH } from "@repo/shared-util-site";
import { ArrowLeft } from "lucide";

import type { Drawing, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";

/** @stability experimental */
export const backLink = (html: Drawing<never>): Shown<never> => {
  const arrow = Icon(html, { node: ArrowLeft, size: "sm" });
  const label = html.span.children(messages.text("back"));
  const line = Cluster(html.span, { gap: "xs", align: "center", nowrap: true });
  return Link(html, { href: DASHBOARD_PATH, quiet: true }).children(line.children(arrow, label));
};
