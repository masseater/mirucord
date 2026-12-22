import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { Match } from "effect";
import type { Effect } from "effect";

import type { Database } from "#/db/index.server";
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

type GatewayJob = Parameters<typeof isGuildJob>[0];

export const runGatewayJob: (job: GatewayJob) => Effect.Effect<void, IngestError, Database> =
  Match.type<GatewayJob>().pipe(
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
