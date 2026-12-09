import type { ReactNode } from "react";

import { IngestStatus } from "#/features/dashboard/guild-settings/ui/ingest-status";
import { RevokePanel } from "#/features/dashboard/guild-settings/ui/revoke-panel";
import { McpUrlPanel } from "#/shared/dashboard";
import type { GuildSettings } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.ui.granted-panels.share-title */
const SHARE_TITLE = "メンバーに URL を共有";

export const GrantedPanels = ({ settings }: Readonly<{ settings: GuildSettings }>): ReactNode => (
  <>
    <McpUrlPanel title={SHARE_TITLE} />
    <IngestStatus settings={settings} />
    <RevokePanel guildId={settings.id} />
  </>
);
