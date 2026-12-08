import type { ReactNode } from "react";

import { FaqAnswer } from "#/features/home/faq/faq-answer";
import type { Question } from "#/features/home/faq/question";
import { BOT, Message } from "#/shared/chat-scene";

export const FaqPair = ({ question }: Readonly<{ question: Question }>): ReactNode => (
  <>
    <Message author={question.reply.author} time={question.time}>
      <h3>{question.reply.text}</h3>
    </Message>
    <Message author={BOT} time={question.time} reply={question.reply}>
      <FaqAnswer answer={question.answer} copy={question.copy} reactions={question.reactions} />
    </Message>
  </>
);
