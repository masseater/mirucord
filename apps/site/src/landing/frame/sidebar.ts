import { verbatim } from "@r_masseater/plover";
import {
  Icon,
  Rail,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroups,
  SidebarHeading,
  SidebarPanel,
  Visible,
  VisuallyHidden,
} from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import { ChevronDown, ChevronRight } from "lucide";

import type { Drawing, Shown } from "#/ui/index.ts";

import { sidebarRows } from "./sidebar-row.ts";
import { CATEGORIES, JUMP_ROWS } from "./sidebar-rows.ts";
import type { Category } from "./sidebar-rows.ts";

/** @hime5 site.landing.frame.sidebar.server */
const SERVER = "みんなのサーバー";
/** @hime5 site.landing.frame.sidebar.label */
const LABEL = verbatim("チャンネル");
/** @hime5 site.landing.frame.sidebar.jump */
const JUMP = verbatim("チャンネルへ移動");
/** @hime5 site.landing.frame.sidebar.folded */
const FOLDED = "(たたまれています)";

const groupOf =
  (html: Drawing<never>) =>
  ({ name, rows }: Category): Shown<never> => {
    const label = SidebarGroupLabel(html.p);
    if (Arr.isReadonlyArrayEmpty(rows)) {
      const folded = VisuallyHidden(html.span).children(verbatim(FOLDED));
      return label.children(Icon(html, { node: ChevronRight, size: "sm" }), verbatim(name), folded);
    }
    return html.div.children(
      label.children(Icon(html, { node: ChevronDown, size: "sm" }), verbatim(name)),
      SidebarGroup(html.ul).children(...sidebarRows(html, rows)),
    );
  };

/** @stability experimental */
export const sidebar = (html: Drawing<never>): Shown<never> => {
  const groups = pipe(CATEGORIES, Arr.map(groupOf(html)));
  return SidebarPanel(html.nav)
    .attr("aria-label", LABEL)
    .children(
      SidebarHeading(html.p).children(verbatim(SERVER)),
      SidebarGroups(html.div).children(...groups),
    );
};

/** @stability experimental */
export const jumpBar = (html: Drawing<never>): Shown<never> =>
  Visible(html.nav, { until: "md" })
    .attr("aria-label", JUMP)
    .children(Rail(html.ul, { item: "fit" }).children(...sidebarRows(html, JUMP_ROWS)));
