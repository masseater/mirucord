import { MASCOT_NAME } from "@repo/shared-util-site";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import cutinMiru from "./cutin-miru.svg";

/** @hime5 web.features.home.problem.cut-in.lead */
const LEAD = `${MASCOT_NAME}が`;
/** @hime5 web.features.home.problem.cut-in.title */
const TITLE = ["ぜんぶ集めて", "くるよ！"] as const;

export const CutIn = (): ReactNode => (
  <div className="cutin">
    <span aria-hidden="true" className="cutin-flash bg-milk" />
    <span aria-hidden="true" className="cutin-lines" />
    <span aria-hidden="true" className="cutin-band cutin-band-sub bg-butter-deep" />
    <span aria-hidden="true" className="cutin-band bg-grape" />
    <img src={cutinMiru} alt="" width="2048" height="2048" loading="lazy" className="cutin-miru" />
    <p className="cutin-title text-milk font-maru font-black">
      <span className="cutin-lead">{LEAD}</span>
      {pipe(
        TITLE,
        Array.map((line) => <span key={line}>{line}</span>),
      )}
    </p>
  </div>
);
