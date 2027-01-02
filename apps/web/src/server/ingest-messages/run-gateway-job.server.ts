import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { Match } from "effect";
import type { Effect } from "effect";

import type { Database } from "#/db/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { forgetGuild } from "#/guild-ingest/index.server";

import { forgetMessages, refreshMessages, storeGatewayMessages } from "./gateway-jobs.server.ts";
import { resyncGuilds } from "./resync.server.ts";
import {
  storeGatewayReactions,
  storeGatewayVoice,
  storeVoiceSnapshot,
  departGatewayMembers,
  storeGatewayMembers,
} from "./stored-events/index.server.ts";
import { syncJoinedGuild, syncKnownGuild } from "./sync-guilds.server.ts";

type GatewayJob = Parameters<typeof isGuildJob>[0];

export const runGatewayJob: (
  job: GatewayJob,
) => Effect.Effect<void, DiscordRequestError, Database> = Match.type<GatewayJob>().pipe(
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
