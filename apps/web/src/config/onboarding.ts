import { MASCOT_NAME } from "./brand.ts";

/** @hime5 web.shared.config.onboarding.sample-prompt */
export const SAMPLE_PROMPT = "去年の夏の思い出を教えて";

/** @hime5 web.shared.config.onboarding.onboarding-steps */
export const ONBOARDING_STEPS = {
  consent: { title: "招待して同意" },
  register: { title: "アプリに URL を登録" },
  ask: { title: `${MASCOT_NAME}に聞く` },
} as const;
