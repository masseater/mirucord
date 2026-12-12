import { it } from "@effect/vitest";
import { CurrentTailSampleBuffer } from "@r_masseater/workers-otel/workers-tracing/effect";
import { Effect, Option } from "effect";
import { expect, vi } from "vite-plus/test";

import { runSampledRequest } from "./index.server.ts";

/** @hime5 web.test.shared.observability.index-server.page-url */
const PAGE_URL = "https://mirucord.test/";

/** @hime5 web.test.shared.observability.index-server.second-copy */
const secondCopy = Effect.sync(() => vi.resetModules()).pipe(
  Effect.andThen(Effect.promise(() => import("./index.server.ts"))),
);

/** @hime5 web.test.shared.observability.index-server.in-sample */
const inSample = Effect.gen(function* inSample() {
  const buffer = yield* CurrentTailSampleBuffer;
  return Option.isSome(buffer);
});

it.effect("a request's tail sample reaches Effects run by another bundled copy of the module", () =>
  Effect.gen(function* tailSampleAcrossCopies() {
    const { runTraced } = yield* secondCopy;
    const respond = Effect.promise(() => runTraced(inSample)).pipe(
      Effect.map((sampled) => Response.json({ sampled })),
    );
    const response = yield* Effect.promise(() => runSampledRequest(new Request(PAGE_URL), respond));
    const body: unknown = yield* Effect.promise(() => response.json());

    expect(body).toStrictEqual({ sampled: true });
  }),
);
