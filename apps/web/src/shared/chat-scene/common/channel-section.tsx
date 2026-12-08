import type { ReactNode } from "react";

import { ChannelHeader } from "#/shared/chat-scene/common/channel-header";
import type { Channel } from "#/shared/chat-scene/common/channels";

export const ChannelSection = ({
  channel,
  children,
}: Readonly<{ channel: Channel; children: ReactNode }>): ReactNode => (
  <section id={channel.id} className="ch-section">
    <div className="ch-pane pb-10">
      <ChannelHeader channel={channel} />
      {children}
    </div>
  </section>
);
