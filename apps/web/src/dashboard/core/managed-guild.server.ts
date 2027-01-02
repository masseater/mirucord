import { eq } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import type { GuildIngest, ManagedGuild } from "#/contract";
import { query, guild, ingestConsent, loadRoleField } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { findMember, keepWhereMember } from "#/discord/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { guildIngestOf, SCOPE_OF_CONSENT } from "#/guild-ingest";
import type { GuildConsent } from "#/guild-ingest";
import { isGuildManager } from "#/permissions";

import { guildIconUrl } from "./guild-icon-url.ts";
import { loadChannels } from "./settings-channels.server.ts";

/** @hime5 web.shared.dashboard.managed-guild-server.guild-membership */
export type GuildMembership = Readonly<{ guildId: string; userId: string }>;

export const managedGuild = ({
  guildId,
  userId,
}: GuildMembership): Effect.Effect<
  Option.Option<Readonly<{ name: string }>>,
  DiscordRequestError,
  Database
> =>
  Effect.all(
    {
      stored: query((db) =>
        db
          .select({ name: guild.name, ownerId: guild.ownerId })
          .from(guild)
          .where(eq(guild.id, guildId)),
      ).pipe(Effect.map(Array.head)),
      rolePermissions: loadRoleField({ guildId, pick: ({ permissions }) => permissions }),
      member: findMember(guildId, userId),
    },
    { concurrency: "unbounded" },
  ).pipe(
    Effect.map(({ stored, rolePermissions, member }) =>
      stored.pipe(
        Option.flatMap(({ name, ownerId }) =>
          member.pipe(
            Option.filter(({ roles }) =>
              isGuildManager({ guildId, ownerId, userId, memberRoleIds: roles, rolePermissions }),
            ),
            Option.as({ name }),
          ),
        ),
      ),
    ),
  );

export const whenManaged = <Value, const Denied, Failure>({
  membership,
  denied,
  use,
}: Readonly<{
  membership: GuildMembership;
  denied: Denied;
  use: (managed: Readonly<{ name: string }>) => Effect.Effect<Value, Failure, Database>;
}>): Effect.Effect<Value | Denied, Failure | DiscordRequestError, Database> =>
  managedGuild(membership).pipe(
    Effect.flatMap((managed): Effect.Effect<Value | Denied, Failure, Database> =>
      Option.match(managed, { onNone: () => Effect.succeed(denied), onSome: use }),
    ),
  );

const managedIngest = (
  guildId: string,
  consent: GuildConsent,
): Effect.Effect<GuildIngest, never, Database> =>
  loadChannels({
    guildId,
    scope: SCOPE_OF_CONSENT[consent],
  }).pipe(
    Effect.map(({ channels }) =>
      guildIngestOf(
        consent,
        pipe(
          channels,
          Array.map(({ ingest }) => ingest),
        ),
      ),
    ),
  );

export const listManagedGuilds = (
  userId: string,
): Effect.Effect<readonly ManagedGuild[], never, Database> =>
  query((db) =>
    db
      .select({ id: guild.id, icon: guild.icon, consent: ingestConsent.state })
      .from(guild)
      .leftJoin(ingestConsent, eq(ingestConsent.guildId, guild.id)),
  ).pipe(
    Effect.flatMap((rows) =>
      keepWhereMember(rows, ({ id, icon, consent }) =>
        managedGuild({ guildId: id, userId }).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.succeedNone,
              onSome: ({ name }) =>
                managedIngest(
                  id,
                  Option.getOrElse(Option.fromNullOr(consent), (): GuildConsent => "awaiting"),
                ).pipe(
                  Effect.map((ingest) =>
                    Option.some({
                      id,
                      name,
                      iconUrl: Option.getOrNull(guildIconUrl(id, icon)),
                      ingest,
                    }),
                  ),
                ),
            }),
          ),
          Effect.catchTag("DiscordRequestError", () =>
            Effect.logWarning("Could not check server management").pipe(
              Effect.annotateLogs({ guildId: id }),
              Effect.as(Option.none<ManagedGuild>()),
            ),
          ),
        ),
      ),
    ),
  );
