import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { REPOSITORY_URL } from "#/config";
import { AppFrame, MascotTip, Panel } from "#/ui";

import { GuideBlockView } from "./guide-block-view.tsx";
import { blockKey } from "./guide-block.ts";
import type { GuideSection } from "./guide-block.ts";

/** @hime5 web.features.guide.ui.guide-document.source */
const SOURCE = "ソースコードは GitHub で公開しています。";

export const GuideDocument = ({
  title,
  tip,
  lead,
  sections,
}: Readonly<{
  title: string;
  tip: string;
  lead: string;
  sections: readonly GuideSection[];
}>): ReactNode => (
  <AppFrame>
    <h1 className="text-dc-bright font-maru text-3xl font-black">{title}</h1>
    <MascotTip>{tip}</MascotTip>
    <p className="text-dc-text leading-loose">{lead}</p>
    {pipe(
      sections,
      Array.map((section) => (
        <Panel key={section.heading}>
          <h2 className="text-dc-bright font-maru text-xl font-black">{section.heading}</h2>
          {pipe(
            section.blocks,
            Array.map((block) => <GuideBlockView key={blockKey(block)} block={block} />),
          )}
        </Panel>
      )),
    )}
    <a href={REPOSITORY_URL} className="hover:text-dc-bright self-start font-bold underline">
      {SOURCE}
    </a>
  </AppFrame>
);
