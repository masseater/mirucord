import { Effect } from "effect";

import type { Database } from "#/db/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { refreshIngest } from "#/guild-ingest/index.server";

import { syncMembers } from "./stored-events/index.server.ts";
import { syncOneGuild } from "./sync-guilds.server.ts";

export const catchUpGuild = (guildId: string): Effect.Effect<void, DiscordRequestError, Database> =>
  syncOneGuild(guildId).pipe(
    Effect.andThen(syncMembers(guildId)),
    Effect.andThen(refreshIngest(guildId)),
  );
