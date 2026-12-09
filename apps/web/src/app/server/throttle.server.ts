import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, String as Str } from "effect";

import { OBJECT_GENERATION, OBJECT_LOCATION } from "#/shared/config";

/** @hime5 web.app.server.throttle-server.rate-limit-period */
const RATE_LIMIT_PERIOD = 60;

/** @hime5 web.app.server.throttle-server.mcp-rate-limit */
const MCP_RATE_LIMIT = { limit: 600, period: RATE_LIMIT_PERIOD } as const;
/** @hime5 web.app.server.throttle-server.auth-rate-limit */
const AUTH_RATE_LIMIT = { limit: 3000, period: RATE_LIMIT_PERIOD } as const;

/** @hime5 web.app.server.throttle-server.rate-limit */
type RateLimit = typeof AUTH_RATE_LIMIT | typeof MCP_RATE_LIMIT;

/** @hime5 web.app.server.throttle-server.too-many-requests */
const TOO_MANY_REQUESTS = 429;
/** @hime5 web.app.server.throttle-server.hex-radix */
const HEX_RADIX = 16;
/** @hime5 web.app.server.throttle-server.hex-width */
const HEX_WIDTH = 2;

/** @hime5 web.app.server.throttle-server.text-encoder */
const textEncoder = new TextEncoder();

const tooManyRequests = (): Response =>
  new Response("Too Many Requests", {
    status: TOO_MANY_REQUESTS,
    headers: { "retry-after": String(RATE_LIMIT_PERIOD) },
  });

const headerOr = (request: Request, name: string, fallback: string): string =>
  Option.fromNullishOr(request.headers.get(name)).pipe(Option.getOrElse(() => fallback));

const clientIp = (request: Request): string => headerOr(request, "cf-connecting-ip", "unknown");

const tokenOrIp = (request: Request): string =>
  headerOr(request, "authorization", `ip:${clientIp(request)}`);

const digestOf = (key: string): Effect.Effect<string> =>
  Effect.promise(() => crypto.subtle.digest("SHA-256", textEncoder.encode(key))).pipe(
    Effect.map((digest) =>
      pipe(
        Array.fromIterable(new Uint8Array(digest)),
        Array.map((byte) => pipe(byte.toString(HEX_RADIX), Str.padStart(HEX_WIDTH, "0"))),
        Array.join(""),
      ),
    ),
  );

const rejection = (
  { limit, period }: RateLimit,
  key: string,
): Effect.Effect<Option.Option<Response>> =>
  digestOf(key).pipe(
    Effect.flatMap((name) =>
      Effect.promise(() =>
        env.REQUEST_COUNTER.getByName(`${name}${OBJECT_GENERATION}`, OBJECT_LOCATION).hit(
          limit,
          period,
        ),
      ),
    ),
    Effect.map((allowed) =>
      Option.liftPredicate(allowed, (passed) => !passed).pipe(Option.map(tooManyRequests)),
    ),
  );

export const mcpRejection = (request: Request): Effect.Effect<Option.Option<Response>> =>
  rejection(MCP_RATE_LIMIT, `mcp:${tokenOrIp(request)}`);

export const authRejection = (request: Request): Effect.Effect<Option.Option<Response>> =>
  rejection(AUTH_RATE_LIMIT, `auth:${clientIp(request)}`);
