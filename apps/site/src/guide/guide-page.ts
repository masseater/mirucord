import { plain, verbatim } from "@r_masseater/plover";
import { Heading, Link, Main } from "@r_masseater/plover/ui";
import { REPOSITORY_URL } from "@repo/shared-util-site";
import { Array as Arr, pipe } from "effect";

import { MascotTip, NoProps, Panel } from "#/ui/index.ts";
import type { Drawing, Shown, TextPage } from "#/ui/index.ts";

import { guideBlockView } from "./guide-block-view.ts";
import type { GuideContent, GuideSection } from "./guide-block.ts";
import { inlineText } from "./inline-text.ts";

/** @hime5 site.guide.guide-page.source */
const SOURCE = "ソースコードは GitHub で公開しています。";

const sectionOf =
  (html: Drawing<never>) =>
  ({ heading, blocks }: GuideSection): Shown<never> => {
    const drawn = pipe(blocks, Arr.map(guideBlockView(html)));
    return Panel(html, verbatim(heading), drawn);
  };

/** @stability experimental */
export const guidePage = <const Name extends string>(
  name: Name,
  { title, tip, lead, sections }: GuideContent,
): TextPage<Name> =>
  plain(name, NoProps, (html) => {
    const source = Link(html, { href: REPOSITORY_URL }).children(verbatim(SOURCE));
    const panels = pipe(sections, Arr.map(sectionOf(html)));
    return Main(html, { width: "md", gap: "lg" }).children(
      Heading(html, { level: 1 }).children(verbatim(title)),
      MascotTip(html, verbatim(tip)),
      html.p.children(...inlineText(html, lead)),
      ...panels,
      html.p.children(source),
    );
  });
