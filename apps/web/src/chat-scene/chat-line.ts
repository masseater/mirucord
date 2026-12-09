import type { Author } from "./author.ts";
import type { Reply } from "./message.tsx";
import type { Reaction } from "./reactions.tsx";

/** @hime5 web.shared.chat-scene.message.chat-line.chat-line */
export type ChatLine = Readonly<{
  author: Author;
  text: string;
  reply?: Reply;
  reactions: readonly Reaction[];
}>;
