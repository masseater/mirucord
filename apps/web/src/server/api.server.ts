import { gatewayPath } from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { Effect, Record } from "effect";

import { getAuth } from "#/auth/index.server";
import { receiveGatewayEvent } from "#/ingest-messages/index.server";
import { runTraced } from "#/observability/index.server";

/** @hime5 web.app.server.api-server.health-route */
const HEALTH_ROUTE = "GET /api/health";

/** @hime5 web.app.server.api-server.gateway-route */
const GATEWAY_ROUTE = `POST ${gatewayPath()}`;

const health = (): Response =>
  Response.json({
    status: "ok",
    version: env.VERSION.tag,
    versionId: env.VERSION.id,
    deployedAt: env.VERSION.timestamp,
  });

const receive = (request: Request): Promise<Response> =>
  runTraced(
    Effect.promise(() => request.text()).pipe(
      Effect.flatMap((body) =>
        receiveGatewayEvent({ body, headers: Record.fromEntries(request.headers) }),
      ),
      Effect.withSpan(GATEWAY_ROUTE),
    ),
  );

export const serveApi = (request: Request): Response | Promise<Response> => {
  const { pathname } = new URL(request.url);
  const route = `${request.method} ${pathname}`;
  if (route === HEALTH_ROUTE) {
    return health();
  }
  if (route === GATEWAY_ROUTE) {
    return receive(request);
  }
  return getAuth().handler(request);
};
