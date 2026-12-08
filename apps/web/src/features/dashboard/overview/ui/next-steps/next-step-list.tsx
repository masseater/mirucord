import type { ReactNode } from "react";

import type { ConsentStep, RegisterStep } from "#/features/dashboard/overview/model/next-steps";
import { InviteGuide } from "#/features/dashboard/overview/ui/next-steps/invite-guide";
import { NextStep } from "#/features/dashboard/overview/ui/next-steps/next-step";
import { WaitingGuildLink } from "#/features/dashboard/overview/ui/next-steps/waiting-guild-link";
import { MCP_URL, ONBOARDING_STEPS, SAMPLE_PROMPT } from "#/shared/config";
import { GuildItems } from "#/shared/dashboard";
import { CopyBlock } from "#/shared/ui/copy-block";

export const NextStepList = ({
  consent,
  register,
  inviteUrl,
}: Readonly<{ consent: ConsentStep; register: RegisterStep; inviteUrl: string }>): ReactNode => (
  <ol className="flex flex-col gap-4">
    <NextStep order={1} title={ONBOARDING_STEPS.consent.title} state={consent.status}>
      {consent.status === "awaiting" && (
        <GuildItems
          guilds={consent.guilds}
          className="flex flex-wrap gap-2"
          item={WaitingGuildLink}
        />
      )}
      {consent.status === "invite" && <InviteGuide inviteUrl={inviteUrl} />}
    </NextStep>
    <NextStep order={2} title={ONBOARDING_STEPS.register.title} state={register.status}>
      <CopyBlock text={MCP_URL} />
    </NextStep>
    <NextStep order={3} title={ONBOARDING_STEPS.ask.title} state="todo">
      <CopyBlock text={SAMPLE_PROMPT} />
    </NextStep>
  </ol>
);
