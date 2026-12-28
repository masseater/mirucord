import { Effect } from "effect";
import { Reactivity } from "effect/reactivity";
import { Command, Component } from "effect/ui";

import { DASHBOARD } from "./keys.ts";

/**
 * @hime5 site.dashboard-api.refresh-dashboard.refresh-dashboard
 * @stability experimental
 */
export const RefreshDashboard = Command.make("dashboard/Refresh", {}, () =>
  Reactivity.invalidate([DASHBOARD]).pipe(Effect.as(Component.noop)),
);
