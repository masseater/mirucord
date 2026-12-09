import type { ReactNode } from "react";

import type { SettingsChannel } from "#/shared/dashboard/index.server";
import { ChannelIcon } from "#/shared/ui/channel-icon";

/** @hime5 web.shared.dashboard.ui.channel-label.kind-label */
const KIND_LABEL = {
  text: "",
  announcement: "アナウンス",
  voice: "ボイス",
  stage: "ステージ",
  forum: "フォーラム",
} as const;

export const ChannelLabel = ({ channel }: Readonly<{ channel: SettingsChannel }>): ReactNode => (
  <span className="inline-flex items-center gap-1">
    <ChannelIcon kind={channel.kind} size="sm" />
    {channel.kind !== "text" && <span className="sr-only">{KIND_LABEL[channel.kind]}</span>}
    {channel.name}
  </span>
);
