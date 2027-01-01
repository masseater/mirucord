import { it } from "@effect/vitest";
import { workerStarts } from "@r_masseater/kelvorin/startup";
import { Effect } from "effect";
import { expect } from "vite-plus/test";

/** @hime5 web.test.server.index-startup.bundling */
const BUNDLING = { timeout: 120_000 };

it.live(
  "the Worker starts bundled the way Alchemy deploys it",
  () =>
    Effect.gen(function* startup() {
      const started = yield* Effect.promise(() =>
        workerStarts(new URL("./index.ts", import.meta.url)),
      );

      expect(started).toBeUndefined();
    }),
  BUNDLING,
);
