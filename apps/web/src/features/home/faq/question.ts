import type { Reply, Reaction } from "#/shared/chat-scene";

/** @hime5 web.features.home.faq.question.question */
export type Question = Readonly<{
  time: string;
  answer: string;
  copy?: string | undefined;
  reply: Reply;
  reactions: readonly Reaction[];
}>;
