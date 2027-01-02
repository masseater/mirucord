import { Array, pipe } from "effect";

import { isGuildAwaiting, isGuildWithdrawing } from "#/contract/index.ts";
import type { ManagedGuild, ReadyDashboard } from "#/contract/index.ts";

/** @hime5 site.overview.next-steps.consent-step */
export type ConsentStep =
  | Readonly<{ status: "awaiting"; guilds: readonly ManagedGuild[] }>
  | Readonly<{ status: "invite" }>
  | Readonly<{ status: "done" }>;

/** @hime5 site.overview.next-steps.register-step */
export type RegisterStep = Readonly<{ status: "todo" }> | Readonly<{ status: "done" }>;

/** @hime5 site.overview.next-steps.next-steps */
export type NextSteps =
  | Readonly<{ status: "pending"; consent: ConsentStep; register: RegisterStep }>
  | Readonly<{ status: "finished" }>;

const canSearch = ({ guilds, readable }: ReadyDashboard): boolean =>
  (readable.status === "ready" && Array.isReadonlyArrayNonEmpty(readable.guilds)) ||
  pipe(
    guilds,
    Array.some((guild) => !isGuildWithdrawing(guild)),
  );

const consentStepOf = (dashboard: ReadyDashboard): ConsentStep => {
  const awaiting = pipe(dashboard.guilds, Array.filter(isGuildAwaiting));
  if (Array.isReadonlyArrayNonEmpty(awaiting)) {
    return { status: "awaiting", guilds: awaiting };
  }
  if (canSearch(dashboard)) {
    return { status: "done" };
  }
  return { status: "invite" };
};

const registerStepOf = ({ apps }: ReadyDashboard): RegisterStep => {
  if (Array.isReadonlyArrayNonEmpty(apps)) {
    return { status: "done" };
  }
  return { status: "todo" };
};

export const nextStepsOf = (dashboard: ReadyDashboard): NextSteps => {
  const consent = consentStepOf(dashboard);
  const register = registerStepOf(dashboard);
  if (consent.status === "done" && register.status === "done") {
    return { status: "finished" };
  }
  return { status: "pending", consent, register };
};
