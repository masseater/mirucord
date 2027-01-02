import { it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { expect } from "vite-plus/test";

import { mcpRejection } from "./throttle.server.ts";

/** @hime5 web.test.app.server.throttle-server.none-allowed */
const NONE_ALLOWED = 0;
/** @hime5 web.test.app.server.throttle-server.one-more */
const ONE_MORE = 1;
/** @hime5 web.test.app.server.throttle-server.too-many-requests */
const TOO_MANY_REQUESTS = 429;

/** @hime5 web.test.app.server.throttle-server.exhausted */
interface Exhausted {
  readonly allowed: number;
  readonly rejected: Response;
}

const exhaust = (request: Request, allowed: number): Effect.Effect<Exhausted> =>
  mcpRejection(request).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => exhaust(request, allowed + ONE_MORE),
        onSome: (rejected) => Effect.succeed({ allowed, rejected }),
      }),
    ),
  );

const mcpRequest = (headers: Readonly<Record<string, string>>): Request =>
  new Request("https://example.test/mcp", { headers });

it.live("rejects MCP requests over the limit with 429", () =>
  Effect.gen(function* overLimit() {
    const { allowed, rejected } = yield* exhaust(
      mcpRequest({ authorization: "Bearer over-limit" }),
      NONE_ALLOWED,
    );

    expect(allowed).toBeGreaterThan(NONE_ALLOWED);
    expect(rejected.status).toBe(TOO_MANY_REQUESTS);
  }),
);

it.live("keys requests without a token by client IP", () =>
  Effect.gen(function* byClientIp() {
    yield* exhaust(mcpRequest({ "cf-connecting-ip": "192.0.2.1" }), NONE_ALLOWED);
    const sameIp = yield* mcpRejection(mcpRequest({ "cf-connecting-ip": "192.0.2.1" }));
    const otherIp = yield* mcpRejection(mcpRequest({ "cf-connecting-ip": "192.0.2.2" }));

    expect(Option.isSome(sameIp)).toBe(true);
    expect(Option.isNone(otherIp)).toBe(true);
  }),
);
