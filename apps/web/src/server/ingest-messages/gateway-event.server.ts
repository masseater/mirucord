import {
  gatewayJobSchema,
  subjectOf,
  verifyGatewayEvent,
} from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { Effect, Option, Schema } from "effect";

import type { Database } from "#/db/index.server";

import { runGatewayJob } from "./run-gateway-job.server.ts";

/** @hime5 web.features.ingest-messages.api.gateway-event-server.processed */
const PROCESSED = 200;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.failed */
const FAILED = 500;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.bad-request */
const BAD_REQUEST = 400;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.unauthorized */
const UNAUTHORIZED = 401;

const decodeJob = Schema.decodeOption(Schema.fromJsonString(gatewayJobSchema()));

const processEvent = (body: string): Effect.Effect<Response, never, Database> =>
  Option.match(decodeJob(body), {
    onNone: () => Effect.succeed(new Response("Malformed gateway event", { status: BAD_REQUEST })),
    onSome: (job) =>
      runGatewayJob(job).pipe(
        Effect.as(new Response("Processed", { status: PROCESSED })),
        Effect.catchCause((cause) =>
          Effect.logError("Gateway event failed", cause).pipe(
            Effect.annotateLogs(subjectOf(job)),
            Effect.as(new Response("Gateway event failed", { status: FAILED })),
          ),
        ),
      ),
  });

export const receiveGatewayEvent = ({
  body,
  headers,
}: Readonly<{
  body: string;
  headers: Readonly<Record<string, string>>;
}>): Effect.Effect<Response, never, Database> => {
  if (
    !verifyGatewayEvent({
      botToken: env.DISCORD_BOT_TOKEN,
      body,
      headers,
    })
  ) {
    return Effect.succeed(new Response("Invalid gateway signature", { status: UNAUTHORIZED }));
  }
  return processEvent(body);
};
