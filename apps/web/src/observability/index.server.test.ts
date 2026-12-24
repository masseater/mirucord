import { AsyncLocalStorage } from "node:async_hooks";

import { it } from "@effect/vitest";
import {
  CurrentTailSampleBuffer,
  verifyMarkerIn,
} from "@r_masseater/workers-otel/workers-tracing/effect";
import { tracing } from "cloudflare:workers";
import { Effect, Function, Inspectable, Option } from "effect";
import { expect, vi } from "vite-plus/test";

import { runSampledRequest, runTraced } from "./index.server.ts";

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
    const copy = yield* secondCopy;
    const respond = Effect.promise(() => copy.runTraced(inSample)).pipe(
      Effect.map((sampled) => Response.json({ sampled })),
    );
    const response = yield* Effect.promise(() => runSampledRequest(new Request(PAGE_URL), respond));
    const body: unknown = yield* Effect.promise(() => response.json());

    expect(body).toStrictEqual({ sampled: true });
  }),
);

/** @hime5 web.test.shared.observability.index-server.active-span */
const activeSpan = new AsyncLocalStorage<string>();

/** @hime5 web.test.shared.observability.index-server.page-storage */
const pageStorage = new AsyncLocalStorage<string>();

/** @hime5 web.test.shared.observability.index-server.traced-invocation */
const tracedInvocation = Effect.acquireRelease(
  Effect.sync(() => {
    const getActiveSpan = tracing.getActiveSpan.bind(tracing);
    return vi.spyOn(tracing, "getActiveSpan").mockImplementation(() => {
      const span = getActiveSpan();
      const spanContext = { traceId: "invocation", spanId: activeSpan.getStore() ?? "fetch" };
      return Object.defineProperty(span, "spanContext", {
        configurable: true,
        value: () => spanContext,
      });
    });
  }),
  (spy) =>
    Effect.sync(() => {
      spy.mockRestore();
    }),
);

it.effect("an Effect run below a platform span reads the storage entered for the page", () =>
  Effect.gen(function* storageBelowSpan() {
    yield* tracedInvocation;
    const readStorage = Effect.sync(() => pageStorage.getStore() ?? "lost");
    const respond = Effect.promise(() =>
      pageStorage.run("page", () => activeSpan.run("GET /", () => runTraced(readStorage))),
    ).pipe(Effect.map((storage) => Response.json({ storage })));
    const response = yield* Effect.promise(() => runSampledRequest(new Request(PAGE_URL), respond));
    const body: unknown = yield* Effect.promise(() => response.json());

    expect(body).toStrictEqual({ storage: "page" });
  }),
);

/** @hime5 web.test.shared.observability.index-server.place-order */
const placeOrder = Effect.fn(function* placeOrder() {
  yield* Effect.void;
});

it.effect.each([
  { span: "db.query", inner: Effect.void.pipe(Effect.withSpan("db.query")) },
  { span: "placeOrder", inner: placeOrder() },
])("a verified request's wide event holds the span $span run inside it", ({ span, inner }) =>
  Effect.gen(function* spansOfInnerRuns() {
    const info = yield* Effect.acquireRelease(
      Effect.sync(() => vi.spyOn(console, "info").mockImplementation(Function.constVoid)),
      (spy) =>
        Effect.sync(() => {
          spy.mockRestore();
        }),
    );
    const respond = Effect.promise(() => runTraced(inner)).pipe(Effect.as(new Response("page")));
    const headers = { [verifyMarkerIn((name) => name)]: "test" };
    yield* Effect.promise(() => runSampledRequest(new Request(PAGE_URL, { headers }), respond));

    expect(Inspectable.toStringUnknown(info.mock.calls)).toContain(span);
  }),
);
