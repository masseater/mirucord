import { verbatim } from "@r_masseater/plover";
import { Badge, Cluster, Icon, List, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ArrowRight } from "lucide";

import type { FlowEdge } from "./guide-block.ts";

const edgeOf =
  (html: Html.H<never>) =>
  ({ from, label, to }: FlowEdge): View.Content<never> => {
    const source = Badge(html.span).children(verbatim(from));
    const target = Badge(html.span).children(verbatim(to));
    const line = Text(html.span, { size: "sm", quiet: true }).children(verbatim(label));
    const arrow = Icon(html, { node: ArrowRight, size: "sm" });
    const row = Cluster(html.div, { gap: "sm", align: "center" });
    return html.li.children(row.children(source, line, arrow, target));
  };

/** @stability experimental */
export const guideFlow = (html: Html.H<never>, edges: readonly FlowEdge[]): View.Content<never> => {
  const rows = pipe(edges, Arr.map(edgeOf(html)));
  return List(html.ul, { gap: "sm" }).children(rows);
};
