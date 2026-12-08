import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import type { Scene } from "#/shared/chat-scene/common/scene";
import { Message } from "#/shared/chat-scene/message/message";
import { Reactions } from "#/shared/chat-scene/message/reactions";

export const SceneChatter = ({ scene }: Readonly<{ scene: Scene }>): ReactNode =>
  scene.chatter && (
    <div>
      {pipe(
        scene.chatter,
        Array.map((line) => (
          <Message key={line.text} author={line.author} time={scene.time} reply={line.reply}>
            <p>{line.text}</p>
            <Reactions items={line.reactions} />
          </Message>
        )),
      )}
    </div>
  );
