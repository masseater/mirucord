import { securedResponse } from "@r_masseater/workers-otel/security-headers/response";
import { MCP_URL } from "@repo/shared-util-site";
import { Array as Arr, Effect, Option, pipe, Record, String as Str } from "effect";

import { getAuth } from "#/auth/index.server";
import { RESPONSE_HEADERS } from "#/config";
import { ingestDeliveries, resyncGuilds } from "#/ingest-messages/index.server";
import { runSampledRequest, runTraced } from "#/observability/index.server";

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
/** @hime5 web.app.server.home-path */
const HOME_PATH = "/";
/** @hime5 web.app.server.other-path */
const OTHER_PATH = "/*";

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

const pageRoute = ({ method, url }: Request): string => {
  const path = pipe(
    Option.liftPredicate(HOME_PATH, (home) => new URL(url).pathname === home),
    Option.getOrElse(() => OTHER_PATH),
  );
  return `${method} ${path}`;
};

const renderPage = (request: Request): Promise<Response> => {
  const rendered = Effect.promise(() => import("@tanstack/react-start/server-entry")).pipe(
    Effect.flatMap(({ default: pages }) =>
      Effect.promise(() => Promise.resolve(pages.fetch(request))),
    ),
  );
  const span = pageRoute(request);
  return runTraced(rendered.pipe(Effect.withSpan(span)));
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

const route: Serve = (request) => {
  const { pathname } = new URL(request.url);
  if (pathname === MCP_PATH) {
    return unlessRejected(mcpRejection(request), () => serveMcp(request));
  }
  const [, serve] = pipe(
    PREFIXED_ROUTES,
    Arr.findFirst(([prefix]) => Str.startsWith(prefix)(pathname)),
    Option.getOrElse((): (typeof PREFIXED_ROUTES)[number] => [HOME_PATH, renderPage]),
  );
  return serve(request);
};

const missingIn = (headers: Headers): readonly (readonly [string, string])[] =>
  pipe(
    Record.toEntries(RESPONSE_HEADERS),
    Arr.filter(([name]) => !headers.has(name)),
  );

const unindexed = (request: Request): Promise<Response> =>
  runSampledRequest(
    request,
    Effect.promise(() => securedResponse(() => route(request))).pipe(
      Effect.map((indexed) => {
        const response = new Response(indexed.body, indexed);
        response.headers.set("X-Robots-Tag", "noindex");
        for (const [name, value] of missingIn(response.headers)) {
          response.headers.set(name, value);
        }
        return response;
      }),
    ),
  );

const worker: ExportedHandler = {
  fetch: unindexed,
  queue: (batch): Promise<void> => runTraced(ingestDeliveries(batch.messages)),
  scheduled: (): Promise<void> => runTraced(resyncGuilds),
};

export { GuildArchive } from "#/guild-message/index.server";
export { Dashboard } from "#/dashboard/index.server";
export { NeuronBudget } from "#/ai/index.server";
export { RequestCounter } from "./request-counter.server.ts";
export default worker;
