import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { ChannelRow } from "./channel-row.tsx";

/** @hime5 web.features.home.features.channel-list.channels */
const CHANNELS = [
  { name: "# ざつだん", mark: "◎", visible: true },
  { name: "# げーむ部", mark: "◎", visible: true },
  { name: "# 運営だけ", mark: "×", visible: false },
] as const;

export const ChannelList = (): ReactNode => (
  <ul className="grid gap-1 text-sm">
    {pipe(
      CHANNELS,
      Array.map((channel) => (
        <ChannelRow
          key={channel.name}
          name={channel.name}
          mark={channel.mark}
          visible={channel.visible}
        />
      )),
    )}
  </ul>
);
