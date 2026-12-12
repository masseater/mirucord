import { Effect, Option } from "effect";

import { query, guild } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { botInviteUrl } from "#/discord/index.server";
import { guildLimit } from "#/guild-ingest/index.server";

/** @hime5 web.features.home.steps.api.invite-server.no-guilds */
const NO_GUILDS = 0;

/** @hime5 web.features.home.steps.api.invite-server.invite */
export type Invite =
  | Readonly<{ status: "open"; url: string; remaining: number }>
  | Readonly<{ status: "full"; limit: number }>;

const registeredGuilds: Effect.Effect<number, never, Database> = query((db) => db.$count(guild));

export const invite: Effect.Effect<Invite, never, Database> = Effect.all(
  {
    limit: guildLimit,
    registered: registeredGuilds,
  },
  { concurrency: 1 },
).pipe(
  Effect.map(({ limit, registered }): Invite => {
    const remaining = limit - registered;
    return Option.match(
      Option.liftPredicate(remaining, (left) => left > NO_GUILDS),
      {
        onNone: () => ({ status: "full", limit }),
        onSome: (left) => ({ status: "open", url: botInviteUrl(), remaining: left }),
      },
    );
  }),
);
