import { Cluster, Icon, Link } from "@r_masseater/plover/ui";
import { DASHBOARD_PATH } from "@repo/shared-util-site";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ArrowLeft } from "lucide";

import { messages } from "./messages.ts";

/** @stability experimental */
export const backLink = (html: Html.H<never>): View.Content<never> => {
  const arrow = Icon(html, { node: ArrowLeft, size: "sm" });
  const label = html.span.children(messages.text("back"));
  const line = Cluster(html.span, { gap: "xs", align: "center", nowrap: true });
  return Link(html, { href: DASHBOARD_PATH, quiet: true }).children(line.children(arrow, label));
};
