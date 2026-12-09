import type { ReactNode } from "react";

import { AnswerLinks } from "#/features/home/hero/answer-links";
import { AnswerStatus } from "#/features/home/hero/answer-status";

/** @hime5 web.features.home.hero.answer-body.question */
const QUESTION = "去年のキャンプでカレー焦がしたの誰だっけ？";
/** @hime5 web.features.home.hero.answer-body.answer-lead */
const ANSWER_LEAD = "たなかさんです。その夜に「";
/** @hime5 web.features.home.hero.answer-body.decision */
const DECISION = "次こそカレー焦がさない";
/** @hime5 web.features.home.hero.answer-body.answer-tail */
const ANSWER_TAIL = "」と誓っていました。";

export const AnswerBody = (): ReactNode => (
  <div className="grid gap-3 px-4 py-4">
    <p className="bg-lavender ml-auto w-fit rounded-2xl rounded-br-sm px-3 py-1.5 text-sm font-bold">
      {QUESTION}
    </p>
    <AnswerStatus />
    <p className="answer-reveal text-sm leading-relaxed font-bold">
      {ANSWER_LEAD}
      <span className="marker-butter">{DECISION}</span>
      {ANSWER_TAIL}
    </p>
    <div className="answer-reveal">
      <AnswerLinks />
    </div>
  </div>
);
