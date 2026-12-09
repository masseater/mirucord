import type { ReactNode } from "react";

import type { ConsentStep, RegisterStep } from "#/features/dashboard/overview/model/next-steps";
import { NextStepList } from "#/features/dashboard/overview/ui/next-steps/next-step-list";
import { Panel } from "#/shared/ui/panel";

/** @hime5 web.features.dashboard.overview.ui.next-steps.next-steps-panel.title */
const TITLE = "次にやること";

export const NextStepsPanel = ({
  consent,
  register,
  inviteUrl,
}: Readonly<{ consent: ConsentStep; register: RegisterStep; inviteUrl: string }>): ReactNode => (
  <Panel accent="border-lavender-deep">
    <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
    <NextStepList consent={consent} register={register} inviteUrl={inviteUrl} />
  </Panel>
);
