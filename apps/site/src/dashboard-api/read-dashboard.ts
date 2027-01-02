import { publicAccess, queryService, settled } from "@r_masseater/plover";
import { dashboardSchemas, isGuildBusy } from "@repo/dashboard-util-contract";
import { Array as Arr, Duration, Option, pipe } from "effect";
import type { AsyncResult } from "effect/reactivity";

import type { Dashboard } from "#/contract/index.ts";

import { DASHBOARD } from "./keys.ts";

/** @hime5 site.dashboard-api.read-dashboard.busy-seconds */
const BUSY_SECONDS = 5;

/** @hime5 site.dashboard-api.read-dashboard.busy-poll */
const BUSY_POLL = Duration.seconds(BUSY_SECONDS);

const isBusy = (dashboard: Dashboard): boolean =>
  dashboard.status === "ready" && pipe(dashboard.guilds, Arr.some(isGuildBusy));

const pollWhileBusy = (
  result: AsyncResult.AsyncResult<Dashboard>,
): Option.Option<Duration.Duration> =>
  settled(result).pipe(
    Option.filter(isBusy),
    Option.map(() => BUSY_POLL),
  );

/** @stability experimental */
export class ReadDashboard extends queryService<ReadDashboard>()({
  access: publicAccess(),
  success: dashboardSchemas().Dashboard,
  staleTime: 0,
  refetchInterval: (result) => result.pipe(pollWhileBusy, Option.getOrUndefined),
  reactivityKeys: () => [DASHBOARD],
}) {}
