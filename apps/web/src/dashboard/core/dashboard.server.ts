import { Array, Effect, pipe, Option } from "effect";

import { disconnectApp, listConnectedApps } from "#/auth/index.server";
import type { Dashboard, DisconnectResult, EraseResult, GuildListing } from "#/contract";
import type { Database } from "#/db/index.server";
import { botInviteUrl } from "#/discord/index.server";
import { isConsented, readableGuilds } from "#/scope/index.server";

import { eraseOwnMessages } from "./erase-own-messages.server.ts";
import { guildIconUrl } from "./guild-icon-url.ts";
import { listManagedGuilds } from "./managed-guild.server.ts";
import { withSignedInAccount, withSignedInUser } from "./signed-in-account.server.ts";
import type { Caller } from "./signed-in-account.server.ts";

const listReadable = (discordUserId: string): Effect.Effect<GuildListing, never, Database> =>
  readableGuilds(discordUserId).pipe(
    Effect.map((guilds): GuildListing => ({
      status: "ready",
      guilds: pipe(
        guilds,
        Array.filter(isConsented),
        Array.map(({ guildId, name, icon }) => ({
          id: guildId,
          name,
          iconUrl: Option.getOrNull(guildIconUrl(guildId, icon)),
        })),
      ),
    })),
    Effect.catchTag("DiscordRequestError", () =>
      Effect.logWarning("Could not list readable servers").pipe(
        Effect.as<GuildListing>({ status: "unavailable" }),
      ),
    ),
  );

export const loadDashboard: Effect.Effect<Dashboard, never, Caller | Database> =
  withSignedInAccount((user) =>
    Effect.all(
      {
        guilds: listManagedGuilds(user.discordUserId),
        readable: listReadable(user.discordUserId),
        apps: listConnectedApps(user.userId),
      },
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map((parts): Dashboard => ({
        status: "ready",
        name: user.name,
        inviteUrl: botInviteUrl(),
        ...parts,
      })),
    ),
  );

export const disconnectFor = (
  clientId: string,
): Effect.Effect<DisconnectResult, never, Caller | Database> =>
  withSignedInAccount(({ userId }) =>
    disconnectApp({ userId, clientId }).pipe(
      Effect.as<DisconnectResult>({ status: "disconnected" }),
    ),
  );

export const eraseMessagesFor = (
  guildId: string,
): Effect.Effect<EraseResult, never, Caller | Database> =>
  withSignedInUser((authorId) => eraseOwnMessages({ guildId, authorId }));
