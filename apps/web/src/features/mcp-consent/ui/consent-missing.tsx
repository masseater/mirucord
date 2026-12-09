import type { ReactNode } from "react";

import { AppFrame } from "#/shared/ui/app-frame";
import { MascotTip } from "#/shared/ui/mascot-tip";
import { Panel } from "#/shared/ui/panel";

/** @hime5 web.features.mcp-consent.ui.consent-missing.tip */
const TIP = "あれれ、つなぐ相手が見つからないよ";
/** @hime5 web.features.mcp-consent.ui.consent-missing.title */
const TITLE = "この画面はアプリから開いてね";

export const ConsentMissing = (): ReactNode => (
  <AppFrame>
    <MascotTip>{TIP}</MascotTip>
    <Panel>
      <h1 className="text-dc-bright font-maru text-2xl font-black">{TITLE}</h1>
    </Panel>
  </AppFrame>
);
