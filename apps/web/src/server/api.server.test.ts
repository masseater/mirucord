import { it } from "@effect/vitest";
import { gatewayPath, signGatewayEvent } from "@repo/ingest-util-gateway-contract";
import { SITE_ORIGIN } from "@repo/shared-util-site";
import { env } from "cloudflare:workers";
import { DateTime, Effect } from "effect";
import { expect } from "vite-plus/test";

import { runTraced } from "#/observability/index.server";

import { serveApi } from "./api.server.ts";

/** @hime5 web.test.app.server.api-server.bad-request */
const BAD_REQUEST = 400;

it.live("passes the raw gateway body to the gateway handler", () =>
  Effect.gen(function* rawBody() {
    const sentAt = yield* DateTime.now;
    const body = '{"kind":"withdraw"}';
    const request = new Request(`${SITE_ORIGIN}${gatewayPath()}`, {
      method: "POST",
      body,
      headers: {
        "content-type": "application/json",
        ...signGatewayEvent({ botToken: env.DISCORD_BOT_TOKEN, id: "api-test", sentAt, body }),
      },
    });
    const response = yield* Effect.promise(() => runTraced(serveApi(request)));

    expect(response.status).toBe(BAD_REQUEST);
  }),
);
