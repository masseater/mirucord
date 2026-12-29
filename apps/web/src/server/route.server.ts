import { MCP_URL } from "@repo/shared-util-site";
import { env } from "cloudflare:workers";
import { Array as Arr, Effect, Option, pipe, String as Str } from "effect";

import { getAuth } from "#/auth/index.server";
import { runTraced } from "#/observability/index.server";

import { serveApi } from "./api.server.ts";
import { serveMcp } from "./mcp.server.ts";
import { authRejection, mcpRejection } from "./throttle.server.ts";

/** @hime5 web.app.server.mcp-path */
const MCP_PATH = new URL(MCP_URL).pathname;
/** @hime5 web.app.server.api-prefix */
const API_PREFIX = "/api/";
/** @hime5 web.app.server.auth-prefix */
const AUTH_PREFIX = "/api/auth/";
/** @hime5 web.app.server.well-known-prefix */
const WELL_KNOWN_PREFIX = "/.well-known/";

const unlessRejected = (
  rejection: Effect.Effect<Option.Option<Response>>,
  next: () => Response | Promise<Response>,
): Promise<Response> => {
  const respond = Option.match({
    onSome: Effect.succeed<Response>,
    onNone: () => Effect.promise(() => Promise.resolve(next())),
  });
  return runTraced(rejection.pipe(Effect.flatMap(respond)));
};

/** @hime5 web.server.serve */
type Serve = (request: Request) => Response | Promise<Response>;

const serveAuth: Serve = (request) =>
  unlessRejected(authRejection(request), () => serveApi(request));

const describeAuth: Serve = (request) => getAuth().handler(request);

/** @hime5 web.app.server.prefixed-routes */
const PREFIXED_ROUTES: readonly (readonly [string, Serve])[] = [
  [AUTH_PREFIX, serveAuth],
  [API_PREFIX, serveApi],
  [WELL_KNOWN_PREFIX, describeAuth],
];

export const route: Serve = (request) => {
  const { pathname } = new URL(request.url);
  if (pathname === MCP_PATH) {
    return unlessRejected(mcpRejection(request), () => serveMcp(request));
  }
  return pipe(
    PREFIXED_ROUTES,
    Arr.findFirst(([prefix]) => Str.startsWith(prefix)(pathname)),
    Option.match({
      onNone: () => env.SITE.fetch(request),
      onSome: ([, serve]) => serve(request),
    }),
  );
};
