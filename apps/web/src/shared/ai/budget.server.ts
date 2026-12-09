import { env } from "cloudflare:workers";
import { DateTime, Effect } from "effect";

import { OBJECT_GENERATION, OBJECT_LOCATION } from "#/shared/config";

import type { Spending } from "./neuron-budget.server.ts";

/** @hime5 web.shared.ai.budget-server.budget-name */
const BUDGET_NAME = `account${OBJECT_GENERATION}`;
/** @hime5 web.shared.ai.budget-server.query-limit */
const QUERY_LIMIT = 9000;
/** @hime5 web.shared.ai.budget-server.live-limit */
const LIVE_LIMIT = 8000;
/** @hime5 web.shared.ai.budget-server.background-limit */
const BACKGROUND_LIMIT = 7000;
/** @hime5 web.shared.ai.budget-server.one-day */
const ONE_DAY = 1;

/** @hime5 web.shared.ai.budget-server.priority */
export type Priority = "query" | "live" | "background";

const LIMITS: Readonly<Record<Priority, number>> = {
  query: QUERY_LIMIT,
  live: LIVE_LIMIT,
  background: BACKGROUND_LIMIT,
};

const spendOn = (spending: Spending): Effect.Effect<boolean> =>
  Effect.promise(() => env.NEURON_BUDGET.getByName(BUDGET_NAME, OBJECT_LOCATION).spend(spending));

/** @hime5 web.shared.ai.budget-server.today */
const today = DateTime.now.pipe(Effect.map(DateTime.formatIsoDateUtc));

export const spendNeurons = Effect.fn("spendNeurons")(function* spendNeurons(
  priority: Priority,
  neurons: number,
) {
  const day = yield* today;
  const granted = yield* spendOn({ status: "capped", day, neurons, limit: LIMITS[priority] });
  yield* Effect.annotateCurrentSpan({ priority, neurons, granted });
  return granted;
});

export const settleNeurons = Effect.fn("settleNeurons")(function* settleNeurons(neurons: number) {
  const day = yield* today;
  yield* spendOn({ status: "settled", day, neurons });
});

/** @hime5 web.shared.ai.budget-server.next-budget-day */
export const nextBudgetDay = DateTime.now.pipe(
  Effect.map((now) =>
    DateTime.toEpochMillis(DateTime.add(DateTime.startOf(now, "day"), { days: ONE_DAY })),
  ),
);
