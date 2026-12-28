import { verbatim } from "@r_masseater/plover";
import { Badge, Cluster, Icon, List, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import { ArrowRight } from "lucide";

import type { Drawing, Shown } from "#/ui/index.ts";

import type { FlowEdge } from "./guide-block.ts";

const edgeOf =
  (html: Drawing<never>) =>
  ({ from, label, to }: FlowEdge): Shown<never> => {
    const source = Badge(html.span).children(verbatim(from));
    const target = Badge(html.span).children(verbatim(to));
    const line = Text(html.span, { size: "sm", quiet: true }).children(verbatim(label));
    const arrow = Icon(html, { node: ArrowRight, size: "sm" });
    const row = Cluster(html.div, { gap: "sm", align: "center" });
    return html.li.children(row.children(source, line, arrow, target));
  };

/** @stability experimental */
export const guideFlow = (html: Drawing<never>, edges: readonly FlowEdge[]): Shown<never> => {
  const rows = pipe(edges, Arr.map(edgeOf(html)));
  return List(html.ul, { gap: "sm" }).children(rows);
};
