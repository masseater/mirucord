import { verbatim } from "@r_masseater/plover";
import { List, Scroller, Surface, Text, tones } from "@r_masseater/plover/ui";
import { Array as Arr, Match, pipe } from "effect";

import type { Drawing, Shown } from "#/ui/index.ts";

import type { GuideBlock } from "./guide-block.ts";
import { guideFlow } from "./guide-flow.ts";
import { guideTable } from "./guide-table.ts";
import { inlineText } from "./inline-text.ts";

const itemsOf = (html: Drawing<never>, items: readonly string[]): readonly Shown<never>[] =>
  pipe(
    items,
    Arr.map((item) => html.li.children(...inlineText(html, item))),
  );

const codeOf = (html: Drawing<never>, code: string): Shown<never> =>
  Surface(Scroller(html.div, {}), { tone: tones().muted, padding: "md" })
    .attr("tabindex", "0")
    .children(
      Text(html.pre, { size: "sm", mono: true }).attr("translate", "no").children(verbatim(code)),
    );

/** @stability experimental */
export const guideBlockView =
  (html: Drawing<never>) =>
  (block: GuideBlock): Shown<never> =>
    Match.value(block).pipe(
      Match.discriminatorsExhaustive("type")({
        text: ({ text }) => html.p.children(...inlineText(html, text)),
        list: ({ items }) =>
          List(html.ul, { marker: "disc", gap: "sm" }).children(...itemsOf(html, items)),
        steps: ({ items }) =>
          List(html.ol, { marker: "decimal", gap: "sm" }).children(...itemsOf(html, items)),
        code: ({ code }) => codeOf(html, code),
        table: (table) => guideTable(html, table),
        flow: ({ edges }) => guideFlow(html, edges),
      }),
    );
