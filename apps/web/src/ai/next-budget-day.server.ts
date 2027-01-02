import { DateTime, Effect } from "effect";

/** @hime5 web.shared.ai.budget-server.one-day */
const ONE_DAY = 1;

/** @hime5 web.shared.ai.budget-server.next-budget-day */
export const nextBudgetDay = DateTime.now.pipe(
  Effect.map((now) =>
    now.pipe(DateTime.startOf("day"), DateTime.add({ days: ONE_DAY }), DateTime.toEpochMillis),
  ),
);
