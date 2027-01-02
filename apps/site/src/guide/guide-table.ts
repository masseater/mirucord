import { verbatim } from "@r_masseater/plover";
import { ColumnHeadings, Table, TableBody, TableCell, TableRow } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { GuideBlock } from "./guide-block.ts";
import { inlineText } from "./inline-text.ts";

/** @hime5 site.guide.guide-table.separator */
const SEPARATOR = "、";

type TableBlock = Extract<GuideBlock, Readonly<{ type: "table" }>>;

const rowOf =
  (html: Html.H<never>) =>
  (row: readonly string[]): View.Content<never> => {
    const cells = pipe(
      row,
      Arr.map((cell) => TableCell(html, { wrap: true }).children(...inlineText(html, cell))),
    );
    return TableRow(html).children(cells);
  };

/** @stability experimental */
export const guideTable = (
  html: Html.H<never>,
  { head, rows }: TableBlock,
): View.Content<never> => {
  const columns = pipe(
    head,
    Arr.map((name) => ({ key: name, label: verbatim(name) })),
  );
  const drawn = pipe(rows, Arr.map(rowOf(html)));
  const label = pipe(head, Arr.join(SEPARATOR));
  return Table(html, {
    label: verbatim(label),
    children: [ColumnHeadings(html, columns), TableBody(html).children(drawn)],
  });
};
