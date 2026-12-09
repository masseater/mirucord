import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { FinaleCount } from "#/features/home/problem/finale-count";
import { FinaleTitle } from "#/features/home/problem/finale-title";
import { FragmentCard } from "#/features/home/problem/fragment-card";
import { FRAGMENTS } from "#/features/home/problem/fragment-rows";

import cutinMiru from "./cutin-miru.svg";

/** @hime5 web.features.home.problem.gather-card.sparks */
const SPARKS = [
  "spark-1",
  "spark-2",
  "spark-3",
  "spark-4",
  "spark-5",
  "spark-6",
  "spark-7",
  "spark-8",
] as const;
/** @hime5 web.features.home.problem.gather-card.spark */
const SPARK = "✦";

export const GatherCard = (): ReactNode => (
  <div className="scene-finale">
    <span aria-hidden="true" className="finale-lines finale-part" />
    <span aria-hidden="true" className="finale-burst finale-part" />
    <span aria-hidden="true" className="finale-slab finale-part bg-grape" />
    <span aria-hidden="true" className="finale-stripe finale-part bg-butter-deep" />
    <span aria-hidden="true" className="finale-ring finale-part" />
    <ul aria-hidden="true" className="finale-frags">
      {pipe(
        FRAGMENTS,
        Array.map((fragment) => (
          <FragmentCard
            key={fragment.text}
            className="finale-frag finale-part"
            member={fragment.member}
            text={fragment.text}
          />
        )),
      )}
    </ul>
    <img
      src={cutinMiru}
      alt=""
      width="2048"
      height="2048"
      loading="lazy"
      className="finale-miru finale-part"
    />
    {pipe(
      SPARKS,
      Array.map((spark) => (
        <span key={spark} aria-hidden="true" className="finale-spark finale-part">
          {SPARK}
        </span>
      )),
    )}
    <FinaleTitle />
    <FinaleCount />
  </div>
);
