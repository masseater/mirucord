import type { ReactNode } from "react";

import type { Channel } from "#/shared/chat-scene/common/channels";
import type { Author } from "#/shared/chat-scene/message/author";
import type { ChatLine } from "#/shared/chat-scene/message/chat-line";
import type { Heading } from "#/shared/chat-scene/message/post-heading";
import type { Reaction } from "#/shared/chat-scene/message/reactions";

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
