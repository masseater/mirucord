import type { ReactNode } from "react";

import type { Author } from "./author.ts";
import type { Channel } from "./channels.ts";
import type { ChatLine } from "./chat-line.ts";
import type { Heading } from "./post-heading.tsx";
import type { Reaction } from "./reactions.tsx";

/** @hime5 web.shared.chat-scene.common.scene.scene-ending */
export type SceneEnding =
  | Readonly<{ kind: "none" }>
  | Readonly<{ kind: "system"; event: "join" | "pin"; actor: Author; text: string }>
  | Readonly<{ kind: "content"; content: ReactNode }>;

/** @hime5 web.shared.chat-scene.common.scene.scene */
export type Scene = Readonly<{
  channel: Channel;
  time: string;
  heading: Heading;
  author?: Author;
  figure?: ReactNode;
  reactions?: readonly Reaction[];
  chatter?: readonly ChatLine[];
  ending: SceneEnding;
}>;
