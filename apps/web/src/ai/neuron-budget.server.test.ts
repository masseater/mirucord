import { it } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { describe, expect } from "vite-plus/test";

import { settleNeurons, spendNeurons } from "./budget.server.ts";

/** @hime5 web.test.shared.ai.neuron-budget-server.backfill */
const BACKFILL = 6000;
/** @hime5 web.test.shared.ai.neuron-budget-server.overflow */
const OVERFLOW = 2000;
/** @hime5 web.test.shared.ai.neuron-budget-server.query */
const QUERY = 2000;
/** @hime5 web.test.shared.ai.neuron-budget-server.smallest-spend */
const SMALLEST_SPEND = 1;
/** @hime5 web.test.shared.ai.neuron-budget-server.whole-backfill */
const WHOLE_BACKFILL = 7000;
/** @hime5 web.test.shared.ai.neuron-budget-server.overspent */
const OVERSPENT = 9000;
/** @hime5 web.test.shared.ai.neuron-budget-server.refund */
const REFUND = -2000;
/** @hime5 web.test.shared.ai.neuron-budget-server.image */
const IMAGE = 500;

describe("neuron budget", () => {
  it.effect("lets queries use what backfill and images may not, and starts over each day", () =>
    Effect.gen(function* capped() {
      const firstDay = yield* Effect.all(
        {
          backfill: spendNeurons("background", BACKFILL),
          overflow: spendNeurons("background", OVERFLOW),
          query: spendNeurons("query", QUERY),
          live: spendNeurons("live", SMALLEST_SPEND),
        },
        { concurrency: 1 },
      );

      expect(firstDay).toStrictEqual({ backfill: true, overflow: false, query: true, live: false });

      yield* TestClock.adjust("1 day");
      const nextDay = yield* spendNeurons("background", WHOLE_BACKFILL);

      expect(nextDay).toBe(true);
    }),
  );

  it.effect("counts settled spending over the limit and lets refunds free room", () =>
    Effect.gen(function* settled() {
      yield* TestClock.adjust("5 days");
      yield* settleNeurons(OVERSPENT);
      const query = yield* spendNeurons("query", SMALLEST_SPEND);

      expect(query).toBe(false);

      yield* settleNeurons(REFUND);
      const background = yield* spendNeurons("background", SMALLEST_SPEND);

      expect(background).toBe(false);

      const live = yield* spendNeurons("live", IMAGE);

      expect(live).toBe(true);
    }),
  );
});
