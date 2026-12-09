import type { ReactNode } from "react";

import { AccountPanels } from "#/app/dashboard/account-panels";
import {
  tipFor,
  nextStepsOf,
  GuildList,
  NextStepsPanel,
  ReadableGuildPanel,
} from "#/features/dashboard/overview";
import type { NextSteps, ReadyDashboard } from "#/features/dashboard/overview";
import { McpUrlPanel } from "#/shared/dashboard";
import { MascotTip } from "#/shared/ui/mascot-tip";

/** @hime5 web.app.dashboard.dashboard-view.title */
const TITLE = "管理画面";
/** @hime5 web.app.dashboard.dashboard-view.url-title */
const URL_TITLE = "ほかのアプリに登録する URL";

const stepsOrUrl = (steps: NextSteps, inviteUrl: string): ReactNode => {
  if (steps.status === "pending") {
    return (
      <NextStepsPanel consent={steps.consent} register={steps.register} inviteUrl={inviteUrl} />
    );
  }
  return <McpUrlPanel title={URL_TITLE} />;
};

export const DashboardView = ({
  dashboard,
}: Readonly<{ dashboard: ReadyDashboard }>): ReactNode => {
  const steps = nextStepsOf(dashboard);
  return (
    <>
      <MascotTip>{tipFor(dashboard)}</MascotTip>
      <h1 className="text-dc-bright font-maru text-3xl font-black">{TITLE}</h1>
      {stepsOrUrl(steps, dashboard.inviteUrl)}
      <ReadableGuildPanel listing={dashboard.readable} />
      <AccountPanels apps={dashboard.apps} name={dashboard.name} />
      <hr className="border-dc-line border-t border-dashed" />
      <GuildList guilds={dashboard.guilds} inviteUrl={dashboard.inviteUrl} />
    </>
  );
};
