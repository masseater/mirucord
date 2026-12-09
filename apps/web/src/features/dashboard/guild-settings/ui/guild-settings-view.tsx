import type { ReactNode } from "react";

import { ConsentForm } from "#/features/dashboard/guild-settings/ui/consent-form";
import { ConsentRecord } from "#/features/dashboard/guild-settings/ui/consent-record";
import { GrantedPanels } from "#/features/dashboard/guild-settings/ui/granted-panels";
import type { GuildSettings } from "#/shared/dashboard/index.server";
import { MascotTip } from "#/shared/ui/mascot-tip";

/** @hime5 web.features.dashboard.guild-settings.ui.guild-settings-view.tip */
const TIP = {
  awaiting: "よければ同意してね",
  waiting: "思い出を集めてるよ",
  backfilling: "思い出を集めてるよ",
  done: "思い出を集めたよ",
  withdrawing: "削除中だよ！",
} as const;

export const GuildSettingsView = ({
  settings,
}: Readonly<{ settings: GuildSettings }>): ReactNode => (
  <>
    <MascotTip>{TIP[settings.ingest]}</MascotTip>
    <h1 className="text-dc-bright font-maru text-3xl font-black">{settings.name}</h1>
    {settings.consent.status !== "awaiting" && <ConsentRecord consent={settings.consent} />}
    {settings.consent.status === "awaiting" && <ConsentForm settings={settings} />}
    {settings.consent.status === "granted" && <GrantedPanels settings={settings} />}
  </>
);
