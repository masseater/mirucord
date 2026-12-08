import type { ReactNode } from "react";

import { ForumDisclosureButton } from "#/features/dashboard/guild-settings/ui/forum-disclosure-button";
import { ChannelLabel } from "#/shared/dashboard";
import type { SettingsChannel } from "#/shared/dashboard/index.server";

export const ForumPillToggle = ({ channel }: Readonly<{ channel: SettingsChannel }>): ReactNode => (
  <ForumDisclosureButton
    channelId={channel.id}
    className="bg-dc-active text-dc-text hover:bg-dc-line inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold"
  >
    <ChannelLabel channel={channel} />
  </ForumDisclosureButton>
);
