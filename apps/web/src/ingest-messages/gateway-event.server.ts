import {
  GatewayJobSchema,
  subjectOf,
  verifyGatewayEvent,
} from "@repo/ingest-util-gateway-contract";
import type { GatewayJob } from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { Effect, Match, Option, Schema } from "effect";

import { forgetGuild } from "#/guild-ingest/index.server";

import { forgetMessages, refreshMessages, storeGatewayMessages } from "./gateway-jobs.server.ts";
import type { IngestError } from "./message-page.server.ts";
import { resyncGuilds } from "./resync.server.ts";
import {
  storeGatewayReactions,
  storeGatewayVoice,
  storeVoiceSnapshot,
} from "./store-activity.server.ts";
import { departGatewayMembers, storeGatewayMembers } from "./store-members.server.ts";
import { syncJoinedGuild, syncKnownGuild } from "./sync-guilds.server.ts";

/** @hime5 web.features.ingest-messages.api.gateway-event-server.processed */
const PROCESSED = 200;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.failed */
const FAILED = 500;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.bad-request */
const BAD_REQUEST = 400;
/** @hime5 web.features.ingest-messages.api.gateway-event-server.unauthorized */
const UNAUTHORIZED = 401;

const decodeJob = Schema.decodeOption(Schema.fromJsonString(GatewayJobSchema));

const runJob: (job: GatewayJob) => Effect.Effect<void, IngestError> = Match.type<GatewayJob>().pipe(
  Match.discriminatorsExhaustive("kind")({
    join: ({ guildId }) => syncJoinedGuild(guildId),
    sync: ({ guildId }) => syncKnownGuild(guildId),
    leave: ({ guildId }) => forgetGuild(guildId),
    resync: () => resyncGuilds,
    store: storeGatewayMessages,
    refresh: refreshMessages,
    forget: forgetMessages,
    members: storeGatewayMembers,
    depart: departGatewayMembers,
    voice: storeGatewayVoice,
    voiceSnapshot: storeVoiceSnapshot,
    reactions: storeGatewayReactions,
  }),
);

const processEvent = (body: string): Effect.Effect<Response> =>
  Option.match(decodeJob(body), {
    onNone: () => Effect.succeed(new Response("Malformed gateway event", { status: BAD_REQUEST })),
    onSome: (job) =>
      runJob(job).pipe(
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
}>): Effect.Effect<Response> => {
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
