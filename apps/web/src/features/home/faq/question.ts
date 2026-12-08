import type { Reply, Reaction } from "#/shared/chat-scene";

export type Question = Readonly<{
  time: string;
  answer: string;
  copy?: string | undefined;
  reply: Reply;
  reactions: readonly Reaction[];
}>;
