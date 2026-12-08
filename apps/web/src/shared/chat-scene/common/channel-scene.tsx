import type { ReactNode } from "react";

import { ChannelSection } from "#/shared/chat-scene/common/channel-section";
import type { Scene } from "#/shared/chat-scene/common/scene";
import { SceneChatter } from "#/shared/chat-scene/common/scene-chatter";
import { SceneEnding } from "#/shared/chat-scene/common/scene-ending";
import { SceneMessage } from "#/shared/chat-scene/common/scene-message";

export const ChannelScene = ({ scene }: Readonly<{ scene: Scene }>): ReactNode => (
  <ChannelSection channel={scene.channel}>
    <SceneMessage scene={scene} />
    <SceneChatter scene={scene} />
    <SceneEnding scene={scene} />
  </ChannelSection>
);
