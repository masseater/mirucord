import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/config";

import { BlindChannelNote } from "./blind-channel-note.tsx";
import { ChannelGroups } from "./channel-groups.tsx";
import type { ChannelListProps } from "./channel-groups.tsx";

/** @hime5 web.features.dashboard.guild-settings.ui.readable-channel-list.title */
const TITLE = `${MASCOT_NAME}が見られるチャンネル`;

export const ReadableChannelList = ({ settings, channels }: ChannelListProps): ReactNode => (
  <>
    <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
    <ChannelGroups settings={settings} channels={channels} />
    <BlindChannelNote channels={channels} />
  </>
);
