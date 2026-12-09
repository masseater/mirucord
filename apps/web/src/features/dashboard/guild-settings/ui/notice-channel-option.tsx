import { useCallback } from "react";
import type { ReactNode } from "react";

import { ChannelLabel } from "#/shared/dashboard";
import type { SettingsChannel } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.ui.notice-channel-option.group */
const GROUP = "notice-channel";

export const NoticeChannelOption = ({
  channel,
  checked,
  onChoose,
}: Readonly<{
  channel: SettingsChannel;
  checked: boolean;
  onChoose: (channelId: string) => void;
}>): ReactNode => {
  const choose = useCallback(() => {
    onChoose(channel.id);
  }, [channel.id, onChoose]);
  return (
    <label className="border-dc-line has-checked:border-lavender-deep has-checked:bg-dc-active flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-bold">
      <input
        className="accent-lavender-deep size-4"
        type="radio"
        name={GROUP}
        checked={checked}
        onChange={choose}
      />
      <ChannelLabel channel={channel} />
    </label>
  );
};
