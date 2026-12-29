import { AsyncLocalStorage } from "node:async_hooks";

import { it } from "@effect/vitest";
import { verifyMarkerIn } from "@r_masseater/workers-otel/workers-tracing/effect";
import { tracing } from "cloudflare:workers";
import { Effect, Function, Inspectable } from "effect";
import { expect, vi } from "vite-plus/test";

import { runSampledCall, runSampledRequest, runTraced } from "./index.server.ts";

/** @hime5 web.test.shared.observability.index-server.page-url */
const PAGE_URL = "https://mirucord.test/";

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

/** @hime5 web.test.shared.observability.index-server.marked */
const MARKED = { [verifyMarkerIn((name) => name)]: "test" };

/** @hime5 web.test.shared.observability.index-server.reported */
const reported = Effect.acquireRelease(
  Effect.sync(() => vi.spyOn(console, "info").mockImplementation(Function.constVoid)),
  (spy) =>
    Effect.sync(() => {
      spy.mockRestore();
    }),
).pipe(Effect.map((info) => (): string => Inspectable.toStringUnknown(info.mock.calls)));

it.effect.each([
  { span: "db.query", inner: Effect.void.pipe(Effect.withSpan("db.query")) },
  { span: "placeOrder", inner: placeOrder() },
])("a verified request's wide event holds the span $span run inside it", ({ span, inner }) =>
  Effect.gen(function* spansOfInnerRuns() {
    const events = yield* reported;
    const respond = Effect.promise(() => runTraced(inner)).pipe(Effect.as(new Response("page")));
    const request = new Request(PAGE_URL, { headers: MARKED });
    yield* Effect.promise(() => runSampledRequest(request, respond));

    expect(events()).toContain(span);
  }),
);

it.effect("a verified call's wide event holds the spans of the Effect it runs", () =>
  Effect.gen(function* spansOfCall() {
    const events = yield* reported;
    const caller = new Headers(MARKED);
    const count = Effect.void.pipe(Effect.withSpan("db.query"));
    yield* Effect.promise(() => runSampledCall({ method: "invite", caller }, count));

    expect(events()).toContain("db.query");
  }),
);
