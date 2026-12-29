import { Effect } from "effect";

import type { Invite } from "#/contract";
import { guild, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { botInviteUrl } from "#/discord/index.server";
import { guildLimit } from "#/guild-ingest/index.server";

/** @hime5 web.dashboard.core.invite-server.load-invite */
export const loadInvite: Effect.Effect<Invite, never, Database> = Effect.all(
  { limit: guildLimit, registered: query((db) => db.$count(guild)) },
  { concurrency: 1 },
).pipe(
  Effect.map(({ limit, registered }): Invite => {
    if (registered < limit) {
      return { status: "open", url: botInviteUrl() };
    }
    return { status: "full" };
  }),
);
