import { tracedElysia } from "@r_masseater/workers-otel/workers-tracing/elysia";
import { gatewayPath } from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { Record } from "effect";
import { t } from "elysia";
import { CloudflareAdapter } from "elysia/adapter/cloudflare-worker";

import { getAuth } from "#/auth/index.server";
import { receiveGatewayEvent } from "#/ingest-messages/index.server";
import { runTraced } from "#/observability/index.server";

/** @hime5 web.app.server.api-server.api */
export const api = tracedElysia({ adapter: CloudflareAdapter, aot: false })
  .get("/api/health", () => ({
    status: "ok",
    version: env.VERSION.tag,
    versionId: env.VERSION.id,
    deployedAt: env.VERSION.timestamp,
  }))
  .post(
    gatewayPath(),
    ({ body, request }) =>
      runTraced(receiveGatewayEvent({ body, headers: Record.fromEntries(request.headers) })),
    { parse: "text", body: t.String() },
  )
  .mount((request) => getAuth().handler(request));
