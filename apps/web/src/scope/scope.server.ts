import { and, eq } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { channel, query, guild, ingestConsent, loadRoleField } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { findMember, keepWhereMember } from "#/discord/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { visibleChannelIds } from "#/permissions";
import type { GuildChannel, GuildSnapshot } from "#/permissions";

import { loadConsentDetail } from "./consent-detail.server.ts";
import { CONSENT } from "./ingest-status.ts";
import type { ChannelProgress, Consent } from "./ingest-status.ts";

/** @hime5 web.shared.scope.api.scope-server.stored-channel */
export type StoredChannel = GuildChannel & ChannelProgress & Readonly<{ name: string }>;

/** @hime5 web.shared.scope.api.scope-server.stored-guild */
export type StoredGuild = Omit<GuildSnapshot, "channels"> &
  Readonly<{
    name: string;
    icon: string | null;
    wrappedKey: string;
    consent: Consent;
    channels: readonly StoredChannel[];
  }>;

/** @hime5 web.shared.scope.api.scope-server.readable-guild */
export type ReadableGuild = Readonly<{
  guildId: string;
  name: string;
  icon: string | null;
  consent: Consent;
}>;

/** @hime5 web.shared.scope.api.scope-server.guild-scope */
export type GuildScope = Readonly<{
  guild: StoredGuild;
  visible: readonly string[];
}>;

const loadChannels = (guildId: string): Effect.Effect<readonly StoredChannel[], never, Database> =>
  query((db) =>
    db
      .select({
        id: channel.id,
        name: channel.name,
        parentId: channel.parentId,
        type: channel.type,
        permissionOverwrites: channel.permissionOverwrites,
        newest: channel.newestMessageId,
        backfill: channel.backfill,
      })
      .from(channel)
      .where(and(eq(channel.guildId, guildId), eq(channel.botAccess, "readable"))),
  ).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map((row) => ({
          ...row,
          parentId: Option.fromNullOr(row.parentId),
          newest: Option.fromNullOr(row.newest),
        })),
      ),
    ),
  );

const loadConsent = (guildId: string): Effect.Effect<Consent, never, Database> =>
  loadConsentDetail(guildId).pipe(
    Effect.map(({ status }): Consent => {
      if (status === "granted") {
        return CONSENT.consented;
      }
      return CONSENT.notConsented;
    }),
  );

const loadGuild = (guildId: string): Effect.Effect<Option.Option<StoredGuild>, never, Database> =>
  query((db) =>
    db
      .select({
        name: guild.name,
        icon: guild.icon,
        ownerId: guild.ownerId,
        wrappedKey: guild.wrappedKey,
      })
      .from(guild)
      .where(eq(guild.id, guildId)),
  ).pipe(
    Effect.map(Array.head),
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeedNone,
        onSome: (row) =>
          Effect.all(
            {
              channels: loadChannels(guildId),
              rolePermissions: loadRoleField({ guildId, pick: ({ permissions }) => permissions }),
              consent: loadConsent(guildId),
            },
            { concurrency: "unbounded" },
          ).pipe(Effect.map((parts) => Option.some({ ...row, ...parts, guildId }))),
      }),
    ),
  );

const scopeOf = (
  stored: StoredGuild,
  discordUserId: string,
): Effect.Effect<Option.Option<GuildScope>, DiscordRequestError> =>
  findMember(stored.guildId, discordUserId).pipe(
    Effect.map(
      Option.map(({ roles }) => ({
        guild: stored,
        visible: [
          ...visibleChannelIds(stored, Option.some({ userId: discordUserId, roleIds: roles })),
        ],
      })),
    ),
  );

export const resolveScope = ({
  guildId,
  discordUserId,
}: Readonly<{ guildId: string; discordUserId: string }>): Effect.Effect<
  Option.Option<GuildScope>,
  DiscordRequestError,
  Database
> =>
  loadGuild(guildId).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeedNone,
        onSome: (stored) => scopeOf(stored, discordUserId),
      }),
    ),
  );

const consentOf = (granted: string | null): Consent =>
  Option.match(Option.fromNullOr(granted), {
    onNone: () => "notConsented",
    onSome: () => "consented",
  });

export const readableGuilds = (
  discordUserId: string,
): Effect.Effect<readonly ReadableGuild[], DiscordRequestError, Database> =>
  query((db) =>
    db
      .select({
        guildId: guild.id,
        name: guild.name,
        icon: guild.icon,
        granted: ingestConsent.guildId,
      })
      .from(guild)
      .leftJoin(
        ingestConsent,
        and(eq(ingestConsent.guildId, guild.id), eq(ingestConsent.state, "granted")),
      ),
  ).pipe(
    Effect.flatMap((rows) =>
      keepWhereMember(rows, ({ granted, ...stored }) => {
        const readable: ReadableGuild = { ...stored, consent: consentOf(granted) };
        return findMember(stored.guildId, discordUserId).pipe(Effect.map(Option.as(readable)));
      }),
    ),
  );
