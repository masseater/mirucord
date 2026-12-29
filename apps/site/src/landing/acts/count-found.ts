import { Array as Arr, Number as Num, pipe } from "effect";

/** @hime5 site.landing.acts.count-found.span */
const SPAN = { from: 0.75, until: 0.9126, every: 8 } as const;

/** @hime5 site.landing.acts.count-found.bounds */
const BOUNDS = { minimum: 0, maximum: SPAN.every };

/** @hime5 site.landing.acts.count-found.half */
const HALF = 0.5;

const foundAt = (progress: number): number =>
  Num.clamp(BOUNDS)(
    Math.floor(((progress - SPAN.from) / (SPAN.until - SPAN.from)) * SPAN.every + HALF),
  );

export const countFound = (root: HTMLElement, progress: () => number): void => {
  const counts = pipe(root.querySelectorAll(".scene-count"), Arr.fromIterable);
  const step = (): void => {
    for (const count of counts) {
      count.textContent = `みっけ ${String(foundAt(progress()))} 件`;
    }
    globalThis.requestAnimationFrame(step);
  };
  step();
};
