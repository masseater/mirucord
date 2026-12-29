import { verbatim } from "@r_masseater/plover";
import { Badge, ButtonLink, Cluster, Surface, Text, tones } from "@r_masseater/plover/ui";
import { DASHBOARD_PATH, ONBOARDING_STEPS, SAMPLE_PROMPT } from "@repo/shared-util-site";
import type { View } from "effect/ui";

import type { ReadInvite } from "#/dashboard-api/index.ts";
import { EmbedStack } from "#/landing/chat/index.ts";
import { CopyBlock } from "#/ui/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { InviteChip } from "./invite-chip.ts";
import { SETUP_PROMPT } from "./setup-prompt.ts";

const consent = (html: Drawing<never>): View.Content<never, ReadInvite> => {
  const agree = ButtonLink(html, {
    href: DASHBOARD_PATH,
    size: "md",
    round: true,
    tone: tones().accent,
  });
  return Cluster(html.div, { gap: "sm" }).children(
    InviteChip(html, {}),
    agree.children(verbatim("同意する")),
  );
};

const prompt = (html: Drawing<never>): Shown<never> => {
  const box = Surface(Text(html.div, { size: "sm" }), {
    tone: "secondary",
    flat: true,
    padding: "sm",
  });
  const enter = Badge(html.span, { tone: "primary", shape: "round" });
  return Cluster(box, { justify: "between", align: "center", nowrap: true }).children(
    html.span.children(verbatim(SAMPLE_PROMPT)),
    enter.children(verbatim("↵")),
  );
};

/** @stability experimental */
export const startSteps = (html: Drawing<never>): View.Content<never, ReadInvite> =>
  EmbedStack<ReadInvite>(html, "ol", [
    {
      tone: "lavenderDeep",
      title: `1. ${ONBOARDING_STEPS.consent.title}`,
      body: consent(html),
    },
    {
      tone: "success",
      title: `2. ${ONBOARDING_STEPS.register.title}`,
      body: CopyBlock(html, { key: "setup", props: { text: SETUP_PROMPT } }),
    },
    { tone: "pinkDeep", title: `3. ${ONBOARDING_STEPS.ask.title}`, body: prompt(html) },
  ]);
