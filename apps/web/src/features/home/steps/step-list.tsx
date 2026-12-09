import type { ReactNode } from "react";

import { InviteChip } from "#/features/home/steps/invite-chip";
import { PromptBox } from "#/features/home/steps/prompt-box";
import { SETUP_PROMPT, EmbedStack } from "#/shared/chat-scene";
import type { EmbedItem } from "#/shared/chat-scene";
import { DASHBOARD_PATH, ONBOARDING_STEPS } from "#/shared/config";
import { CopyBlock } from "#/shared/ui/copy-block";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.home.steps.step-list.consent */
const CONSENT = "同意する";

const ITEMS: readonly EmbedItem[] = [
  {
    accent: "border-lavender-deep",
    title: `1. ${ONBOARDING_STEPS.consent.title}`,
    body: (
      <div className="flex flex-wrap gap-2">
        <InviteChip />
        <PopButton href={DASHBOARD_PATH} tone="secondary" size="sm">
          {CONSENT}
        </PopButton>
      </div>
    ),
  },
  {
    accent: "border-mint",
    title: `2. ${ONBOARDING_STEPS.register.title}`,
    body: <CopyBlock text={SETUP_PROMPT} />,
  },
  {
    accent: "border-pink-deep",
    title: `3. ${ONBOARDING_STEPS.ask.title}`,
    body: <PromptBox />,
  },
];

export const StepList = (): ReactNode => <EmbedStack tag="ol" items={ITEMS} />;
