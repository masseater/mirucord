import type { ReactNode } from "react";

import { MEMORY_ID } from "#/features/home/hero/memory";

/** @hime5 web.features.home.hero.answer-links.source */
const SOURCE = "#ざつだん 22:14";
/** @hime5 web.features.home.hero.answer-links.citation */
const CITATION = "思い出を 4 件みつけたよ";

export const AnswerLinks = (): ReactNode => (
  <p className="flex flex-wrap gap-2 text-xs font-bold">
    <a
      href={`#${MEMORY_ID}`}
      className="bg-sky text-ink border-ink rounded-full border-2 px-3 py-0.5 no-underline"
    >
      {SOURCE}
    </a>
    <span className="bg-mint rounded-full px-3 py-1">{CITATION}</span>
  </p>
);
