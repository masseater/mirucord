import type { ReactNode } from "react";

import { McpUrlPanel } from "#/dashboard/core";
import type { GuildSettings } from "#/dashboard/core/index.server";

import { IngestStatus } from "./ingest-status.tsx";
import { RevokePanel } from "./revoke-panel.tsx";

/** @hime5 web.features.dashboard.guild-settings.ui.granted-panels.share-title */
const SHARE_TITLE = "メンバーに URL を共有";

export const GrantedPanels = ({ settings }: Readonly<{ settings: GuildSettings }>): ReactNode => (
  <>
    <McpUrlPanel title={SHARE_TITLE} />
    <IngestStatus settings={settings} />
    <RevokePanel guildId={settings.id} />
  </>
);
