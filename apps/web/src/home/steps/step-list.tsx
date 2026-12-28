import { DASHBOARD_PATH, ONBOARDING_STEPS } from "@repo/shared-util-site";
import type { ReactNode } from "react";

import { SETUP_PROMPT, EmbedStack } from "#/chat-scene";
import type { EmbedItem } from "#/chat-scene";
import { CopyBlock, PopButton } from "#/ui";

import { InviteChip } from "./invite-chip.tsx";
import { PromptBox } from "./prompt-box.tsx";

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
