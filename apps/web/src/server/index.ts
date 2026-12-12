import { securedResponse } from "@r_masseater/masseater-utils/security-headers/response";
import { Array as Arr, Effect, Option, pipe, Record, String as Str } from "effect";

import { MCP_URL, RESPONSE_HEADERS } from "#/config";
import { ingestDeliveries, resyncGuilds } from "#/ingest-messages/index.server";
import { runSampledRequest, runTraced } from "#/observability/index.server";

import { api } from "./api.server.ts";
import { serveMcp } from "./mcp.server.ts";
import { authRejection, mcpRejection } from "./throttle.server.ts";
import { withWebAnalytics } from "./web-analytics.server.ts";

const handleApi = api.handle;

/** @hime5 web.app.server.mcp-path */
const MCP_PATH = new URL(MCP_URL).pathname;
/** @hime5 web.app.server.api-prefix */
const API_PREFIX = "/api/";
/** @hime5 web.app.server.auth-prefix */
const AUTH_PREFIX = "/api/auth/";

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

const renderPage = (request: Request): Promise<Response> =>
  runTraced(
    Effect.promise(() => import("@tanstack/react-start/server-entry")).pipe(
      Effect.flatMap(({ default: pages }) =>
        Effect.promise(() => Promise.resolve(pages.fetch(request))),
      ),
      Effect.flatMap(withWebAnalytics),
    ),
  );

const route = (request: Request): Response | Promise<Response> => {
  const { pathname } = new URL(request.url);
  if (pathname === MCP_PATH) {
    return unlessRejected(mcpRejection(request), () => serveMcp(request));
  }
  if (pipe(pathname, Str.startsWith(AUTH_PREFIX))) {
    return unlessRejected(authRejection(request), () => handleApi(request));
  }
  if (pipe(pathname, Str.startsWith(API_PREFIX))) {
    return handleApi(request);
  }
  return renderPage(request);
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
export { NeuronBudget } from "#/ai/index.server";
export { RequestCounter } from "./request-counter.server.ts";
export default worker;
