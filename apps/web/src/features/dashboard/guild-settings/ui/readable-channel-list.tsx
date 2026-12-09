import type { ReactNode } from "react";

import { BlindChannelNote } from "#/features/dashboard/guild-settings/ui/blind-channel-note";
import { ChannelGroups } from "#/features/dashboard/guild-settings/ui/channel-groups";
import type { ChannelListProps } from "#/features/dashboard/guild-settings/ui/channel-groups";
import { MASCOT_NAME } from "#/shared/config";

/** @hime5 web.features.dashboard.guild-settings.ui.readable-channel-list.title */
const TITLE = `${MASCOT_NAME}が見られるチャンネル`;

export const ReadableChannelList = ({ settings, channels }: ChannelListProps): ReactNode => (
  <>
    <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
    <ChannelGroups settings={settings} channels={channels} />
    <BlindChannelNote channels={channels} />
  </>
);
