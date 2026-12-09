import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { Mascot } from "#/shared/brand";
import { TYPING_DOTS } from "#/shared/chat-scene";
import { MASCOT_NAME } from "#/shared/config";

/** @hime5 web.features.home.hero.answer-status.searching */
const SEARCHING = `${MASCOT_NAME}がさがしてるよ`;
/** @hime5 web.features.home.hero.answer-status.done */
const DONE = `${MASCOT_NAME}が見つけてきたよ`;
/** @hime5 web.features.home.hero.answer-status.done-mark */
const DONE_MARK = "✓";

export const AnswerStatus = (): ReactNode => (
  <p className="answer-status text-ink-soft grid text-xs font-bold">
    <span aria-hidden="true" className="answer-searching flex items-center gap-1.5">
      <Mascot className="motion-safe:animate-wiggle size-6" />
      {SEARCHING}
      {pipe(
        TYPING_DOTS,
        Array.map((dot) => (
          <span key={dot} className="bg-ink-soft size-1 rounded-full motion-safe:animate-pulse" />
        )),
      )}
    </span>
    <span className="answer-done flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className="bg-mint text-ink grid size-6 place-items-center rounded-full"
      >
        {DONE_MARK}
      </span>
      {DONE}
    </span>
  </p>
);
