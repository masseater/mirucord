import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { isGuildCollecting, isGuildWithdrawing } from "#/contract/index.ts";
import type { ReadyDashboard } from "#/contract/index.ts";
import { MascotTip } from "#/ui/index.ts";
import type { Label } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const tipFor = ({ guilds, name }: ReadyDashboard): Label => {
  if (pipe(guilds, Arr.some(isGuildWithdrawing))) {
    return messages.text("tipWithdrawing");
  }
  if (pipe(guilds, Arr.some(isGuildCollecting))) {
    return messages.text("tipCollecting");
  }
  return messages.text("tipWelcome", { name });
};

/** @stability experimental */
export const dashboardTip = (html: Html.H<never>, dashboard: ReadyDashboard): View.Content<never> =>
  MascotTip(html, tipFor(dashboard));
