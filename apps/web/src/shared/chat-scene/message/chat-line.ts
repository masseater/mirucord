import type { Author } from "#/shared/chat-scene/message/author";
import type { Reply } from "#/shared/chat-scene/message/message";
import type { Reaction } from "#/shared/chat-scene/message/reactions";

export type ChatLine = Readonly<{
  author: Author;
  text: string;
  reply?: Reply;
  reactions: readonly Reaction[];
}>;
