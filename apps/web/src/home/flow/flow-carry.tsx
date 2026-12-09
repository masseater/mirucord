import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.features.home.flow.flow-carry.point */
export type Point = Readonly<{ left: string; top: string }>;

/** @hime5 web.features.home.flow.flow-carry.chips */
const CHIPS = [
  { key: "a", leg: "first", tone: "fill-sky-deep" },
  { key: "b", leg: "first", tone: "fill-pink-deep" },
  { key: "c", leg: "first", tone: "fill-butter-deep" },
  { key: "d", leg: "second", tone: "fill-lavender-deep" },
] as const;

export const FlowCarry = ({
  starts,
}: Readonly<{ starts: Readonly<{ first: Point; second: Point }> }>): ReactNode => (
  <g aria-hidden="true">
    {pipe(
      CHIPS,
      Array.map((chip) => (
        <rect
          key={chip.key}
          x={starts[chip.leg].left}
          y={starts[chip.leg].top}
          width="28"
          height="24"
          rx="9"
          data-carry={chip.key}
          className={cn("flow-carry stroke-ink", chip.tone)}
          strokeWidth="3"
        />
      )),
    )}
  </g>
);
