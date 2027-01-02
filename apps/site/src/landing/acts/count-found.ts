import { Number as Num } from "effect";

/** @hime5 site.landing.acts.count-found.span */
const SPAN = { from: 0.75, until: 0.9126, every: 8 } as const;

/** @hime5 site.landing.acts.count-found.bounds */
const BOUNDS = { minimum: 0, maximum: SPAN.every };

/** @hime5 site.landing.acts.count-found.rounding-offset */
const ROUNDING_OFFSET = 0.5;

const foundAt = (progress: number): number =>
  Num.clamp(BOUNDS)(
    Math.floor(((progress - SPAN.from) / (SPAN.until - SPAN.from)) * SPAN.every + ROUNDING_OFFSET),
  );

export const foundText = (progress: number): string => `みっけ ${String(foundAt(progress))} 件`;
