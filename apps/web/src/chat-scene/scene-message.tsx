import type { ReactNode } from "react";

import { BOT } from "./author.ts";
import { Message } from "./message.tsx";
import { PostHeading } from "./post-heading.tsx";
import { Reactions } from "./reactions.tsx";
import type { Scene } from "./scene.ts";

export const SceneMessage = ({ scene }: Readonly<{ scene: Scene }>): ReactNode => (
  <Message author={scene.author ?? BOT} time={scene.time}>
    <PostHeading heading={scene.heading} />
    {scene.figure}
    {scene.reactions && <Reactions items={scene.reactions} />}
  </Message>
);
