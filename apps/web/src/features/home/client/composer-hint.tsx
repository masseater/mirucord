import type { ReactNode } from "react";

import { ChannelLayers } from "#/shared/chat-scene";

/** @hime5 web.features.home.client.composer-hint.suffix */
const SUFFIX = " へメッセージを送信";

export const ComposerHint = (): ReactNode => (
  <ChannelLayers className="grid min-w-0" layerClassName="composer-hint truncate">
    {(channel) => `#${channel.name}${SUFFIX}`}
  </ChannelLayers>
);
