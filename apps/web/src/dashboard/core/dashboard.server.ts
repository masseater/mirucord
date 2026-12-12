import { Array, Effect, pipe } from "effect";

import { disconnectApp, listConnectedApps } from "#/auth/index.server";
import type { ConnectedApp } from "#/auth/index.server";
import type { Database } from "#/db/index.server";
import { botInviteUrl } from "#/discord/index.server";
import { readableGuilds } from "#/scope/index.server";

import { eraseOwnMessages } from "./erase-own-messages.server.ts";
import type { EraseResult } from "./erase-own-messages.server.ts";
import { listManagedGuilds } from "./managed-guild.server.ts";
import type { ManagedGuild } from "./managed-guild.server.ts";
import { withSignedInAccount, withSignedInUser } from "./signed-in-account.server.ts";
import type { SignedOut } from "./signed-in-account.server.ts";

/** @hime5 web.shared.dashboard.dashboard-server.readable-guild */
export type ReadableGuild = Readonly<{
  id: string;
  name: string;
  icon: string | null;
}>;

/** @hime5 web.shared.dashboard.dashboard-server.guild-listing */
export type GuildListing =
  | Readonly<{ status: "ready"; guilds: readonly ReadableGuild[] }>
  | Readonly<{ status: "unavailable" }>;

/** @hime5 web.shared.dashboard.dashboard-server.dashboard */
export type Dashboard =
  | SignedOut
  | Readonly<{
      status: "ready";
      name: string;
      guilds: readonly ManagedGuild[];
      inviteUrl: string;
      readable: GuildListing;
      apps: readonly ConnectedApp[];
    }>;

/** @hime5 web.shared.dashboard.dashboard-server.disconnect-result */
export type DisconnectResult = SignedOut | Readonly<{ status: "disconnected" }>;

const listReadable = (discordUserId: string): Effect.Effect<GuildListing, never, Database> =>
  readableGuilds(discordUserId).pipe(
    Effect.map((guilds): GuildListing => ({
      status: "ready",
      guilds: pipe(
        guilds,
        Array.filter(({ consent }) => consent === "consented"),
        Array.map(({ guildId, name, icon }) => ({ id: guildId, name, icon })),
      ),
    })),
    Effect.catchTag("DiscordRequestError", () =>
      Effect.logWarning("Could not list readable servers").pipe(
        Effect.as<GuildListing>({ status: "unavailable" }),
      ),
    ),
  );

export const loadDashboard: Effect.Effect<Dashboard, never, Database> = withSignedInAccount(
  (user) =>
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

export const disconnectFor = (clientId: string): Effect.Effect<DisconnectResult, never, Database> =>
  withSignedInAccount(({ userId }) =>
    disconnectApp({ userId, clientId }).pipe(
      Effect.as<DisconnectResult>({ status: "disconnected" }),
    ),
  );

export const eraseMessagesFor = (
  guildId: string,
): Effect.Effect<EraseResult | SignedOut, never, Database> =>
  withSignedInUser((authorId) => eraseOwnMessages({ guildId, authorId }));

export type { EraseResult } from "./erase-own-messages.server.ts";
