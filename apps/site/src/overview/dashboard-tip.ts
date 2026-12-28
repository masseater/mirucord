import { Array as Arr, pipe } from "effect";

import type { ReadyDashboard } from "#/contract/index.ts";
import { MascotTip } from "#/ui/index.ts";
import type { Drawing, Label, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const tipFor = ({ guilds, name }: ReadyDashboard): Label => {
  const ingests = new Set(
    pipe(
      guilds,
      Arr.map(({ ingest }) => ingest),
    ),
  );
  if (ingests.has("withdrawing")) {
    return messages.text("tipWithdrawing");
  }
  if (ingests.has("waiting") || ingests.has("backfilling")) {
    return messages.text("tipCollecting");
  }
  return messages.text("tipWelcome", { name });
};

/** @stability experimental */
export const dashboardTip = (html: Drawing<never>, dashboard: ReadyDashboard): Shown<never> =>
  MascotTip(html, tipFor(dashboard));
