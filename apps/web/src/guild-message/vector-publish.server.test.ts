import { it } from "@effect/vitest";
import { runDurableObjectAlarm } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe } from "effect";
import { beforeAll, expect, vi } from "vite-plus/test";

import { guildStore } from "./index.server.ts";
import { GUILD_D, seedScenario } from "./index.test.support.ts";
import {
  answerEmbedding,
  nextsOf,
  progressOf,
  seedEmbeddedSegment,
} from "./vector-publish.test.support.ts";
import type { Progress } from "./vector-publish.test.support.ts";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.rows */
const ROWS = 12_500;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.assign-batch */
const ASSIGN_BATCH = 2048;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.max-alarms */
const MAX_ALARMS = 40;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.timeout */
const TIMEOUT = 300_000;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.started */
const STARTED = 0;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.following */
const FOLLOWING = 1;

const alarmSteps = (steps: readonly Progress[]): Effect.Effect<readonly Progress[]> =>
  Effect.promise(() => runDurableObjectAlarm(guildStore(GUILD_D))).pipe(
    Effect.flatMap((ran) => {
      if (!ran || steps.length >= MAX_ALARMS) {
        return Effect.succeed(steps);
      }
      return progressOf(GUILD_D).pipe(Effect.flatMap((step) => alarmSteps([...steps, step])));
    }),
  );

beforeAll(() => {
  vi.spyOn(env.AI, "run").mockImplementation((_model, inputs) => answerEmbedding(inputs));
  return seedScenario();
});

it.effect(
  "builds the clusters of a large segment over several alarms, each assigning at most one batch",
  () =>
    Effect.gen(function* staged() {
      yield* seedEmbeddedSegment(GUILD_D, ROWS);
      const steps = yield* alarmSteps([]);
      const nexts = nextsOf(steps);
      const last = Option.getOrThrow(Array.last(steps));
      const expectedClusters = Math.round(Math.sqrt(last.sealed));
      const jumps = pipe(
        Array.zip(nexts, Array.drop(nexts, FOLLOWING)),
        Array.map(([before, after]) => after - before),
      );

      expect(Array.head(nexts)).toStrictEqual(Option.some(STARTED));
      expect(
        pipe(
          jumps,
          Array.filter((jump) => jump > ASSIGN_BATCH),
        ),
      ).toStrictEqual([]);
      expect(Option.isNone(last.next)).toBe(true);

      expect(last.sealedClusters).toStrictEqual(Option.some(expectedClusters));
    }),
  TIMEOUT,
);
