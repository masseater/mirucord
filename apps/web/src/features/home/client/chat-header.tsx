import type { ReactNode } from "react";

import { ChannelHeader, ChannelLayers } from "#/shared/chat-scene";

export const ChatHeader = (): ReactNode => (
  <ChannelLayers className="ch-bar bg-dc-chat sticky z-20 h-12" layerClassName="ch-bar-item">
    {(channel) => <ChannelHeader channel={channel} />}
  </ChannelLayers>
);
