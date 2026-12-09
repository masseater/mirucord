import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { NoticeChannelOption } from "#/features/dashboard/guild-settings/ui/notice-channel-option";
import type { SettingsChannel } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.ui.notice-channel-picker.legend */
const LEGEND = "お知らせを投稿するチャンネル";

export const NoticeChannelPicker = ({
  channels,
  value,
  onChoose,
}: Readonly<{
  channels: readonly SettingsChannel[];
  value: string;
  onChoose: (channelId: string) => void;
}>): ReactNode => (
  <fieldset className="flex flex-col gap-2">
    <legend className="text-dc-bright font-maru mb-2 font-black">{LEGEND}</legend>
    <div className="grid gap-2 sm:grid-cols-2">
      {pipe(
        channels,
        Array.map((channel) => (
          <NoticeChannelOption
            key={channel.id}
            channel={channel}
            checked={channel.id === value}
            onChoose={onChoose}
          />
        )),
      )}
    </div>
  </fieldset>
);
