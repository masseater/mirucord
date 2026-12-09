import {
  GatewayJobSchema,
  subjectOf,
  verifyGatewayEvent,
} from "@repo/ingest-util-gateway-contract";
import type { GatewayJob } from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { Effect, Match, Option, Schema } from "effect";

import {
  forgetMessages,
  refreshMessages,
  storeGatewayMessages,
} from "#/features/ingest-messages/api/gateway-jobs.server";
import type { IngestError } from "#/features/ingest-messages/api/message-page.server";
import { resyncGuilds } from "#/features/ingest-messages/api/resync.server";
import {
  storeGatewayReactions,
  storeGatewayVoice,
  storeVoiceSnapshot,
} from "#/features/ingest-messages/api/store-activity.server";
import {
  departGatewayMembers,
  storeGatewayMembers,
} from "#/features/ingest-messages/api/store-members.server";
import { syncJoinedGuild, syncKnownGuild } from "#/features/ingest-messages/api/sync-guilds.server";
import { forgetGuild } from "#/shared/guild-ingest/guild-membership.server";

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
