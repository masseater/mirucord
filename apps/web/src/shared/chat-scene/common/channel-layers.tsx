import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { CHANNELS } from "#/shared/chat-scene/common/channels";
import type { Channel } from "#/shared/chat-scene/common/channels";

export const ChannelLayers = ({
  className,
  layerClassName,
  children,
}: Readonly<{
  className: string;
  layerClassName: string;
  children: (channel: Channel) => ReactNode;
}>): ReactNode => (
  <div className={className}>
    {pipe(
      CHANNELS,
      Array.map((channel) => (
        <div
          key={channel.id}
          data-channel={channel.id}
          className={cn("col-start-1 row-start-1", layerClassName)}
        >
          {children(channel)}
        </div>
      )),
    )}
  </div>
);
