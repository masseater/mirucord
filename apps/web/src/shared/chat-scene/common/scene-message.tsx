import type { ReactNode } from "react";

import type { Scene } from "#/shared/chat-scene/common/scene";
import { BOT } from "#/shared/chat-scene/message/author";
import { Message } from "#/shared/chat-scene/message/message";
import { PostHeading } from "#/shared/chat-scene/message/post-heading";
import { Reactions } from "#/shared/chat-scene/message/reactions";

export const SceneMessage = ({ scene }: Readonly<{ scene: Scene }>): ReactNode => (
  <Message author={scene.author ?? BOT} time={scene.time}>
    <PostHeading heading={scene.heading} />
    {scene.figure}
    {scene.reactions && <Reactions items={scene.reactions} />}
  </Message>
);
