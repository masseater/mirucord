import { MASCOT_NAME } from "@repo/shared-util-site";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.features.home.problem.finale-title.lines */
const LINES = [`${MASCOT_NAME}が`, "ぜんぶ", "見つけてきたよ！"] as const;

export const FinaleTitle = (): ReactNode => (
  <p className="finale-title finale-part font-maru grid justify-items-start font-black">
    {pipe(
      LINES,
      Array.map((line) => (
        <span key={line} className="finale-word finale-part">
          {line}
        </span>
      )),
    )}
  </p>
);
