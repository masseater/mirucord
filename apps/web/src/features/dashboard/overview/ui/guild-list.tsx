import type { ReactNode } from "react";

import { GuildCard } from "#/features/dashboard/overview/ui/guild-card";
import { MASCOT_NAME } from "#/shared/config";
import { GuildItems } from "#/shared/dashboard";
import type { ManagedGuild } from "#/shared/dashboard/index.server";
import { Panel } from "#/shared/ui/panel";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.overview.ui.guild-list.title */
const TITLE = "あなたが管理しているサーバー";
/** @hime5 web.features.dashboard.overview.ui.guild-list.invite */
const INVITE = `${MASCOT_NAME}をサーバーに招待`;

export const GuildList = ({
  guilds,
  inviteUrl,
}: Readonly<{ guilds: readonly ManagedGuild[]; inviteUrl: string }>): ReactNode => (
  <Panel>
    <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
    <GuildItems guilds={guilds} className="grid gap-4 sm:grid-cols-2" item={GuildCard} />
    <PopButton href={inviteUrl} tone="secondary">
      {INVITE}
    </PopButton>
  </Panel>
);
