import { eq } from "drizzle-orm";
import { Boolean, Array, DateTime, Effect, Option, pipe } from "effect";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, query, guild, listGuildIds, role } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { getBotUserId, getGuild } from "#/discord/index.server";
import type { DiscordGuild, DiscordRequestError } from "#/discord/index.server";
import {
  listChannelsOf,
  logDiscordFailure,
  reconcileMembership,
} from "#/guild-ingest/index.server";

import { welcomeGuild } from "./guild-welcome.server.ts";
import { whenIngestEnabled } from "./ingest-flag.server.ts";
import { syncChannels } from "./sync-channels.server.ts";

const syncedFields = ({
  name,
  icon,
  owner_id,
}: DiscordGuild): Pick<typeof guild.$inferInsert, "name" | "icon" | "ownerId"> => ({
  name,
  icon: Option.getOrNull(Option.fromNullishOr(icon)),
  ownerId: owner_id,
});

const updateGuild = (discordGuild: DiscordGuild): Effect.Effect<void, never, Database> =>
  Effect.asVoid(
    query((db) =>
      db.update(guild).set(syncedFields(discordGuild)).where(eq(guild.id, discordGuild.id)),
    ),
  );

/** @hime5 web.features.ingest-messages.api.sync-guilds-server.guild-arrival */
type GuildArrival = "joined" | "known";

const insertGuild = (discordGuild: DiscordGuild): Effect.Effect<GuildArrival, never, Database> =>
  Effect.all({ wrappedKey: createGuildKey, now: DateTime.now }, { concurrency: 1 }).pipe(
    Effect.flatMap(({ wrappedKey, now }) =>
      query((db) =>
        db
          .insert(guild)
          .values({
            id: discordGuild.id,
            ...syncedFields(discordGuild),
            wrappedKey,
            joinedAt: DateTime.toDate(now),
          })
          .onConflictDoNothing({ target: guild.id })
          .returning({ id: guild.id }),
      ),
    ),
    Effect.map((inserted): GuildArrival => {
      if (Array.isReadonlyArrayEmpty(inserted)) {
        return "known";
      }
      return "joined";
    }),
  );

const upsertGuild = (discordGuild: DiscordGuild): Effect.Effect<GuildArrival, never, Database> =>
  insertGuild(discordGuild).pipe(
    Effect.tap((arrival) => {
      if (arrival === "joined") {
        return Effect.void;
      }
      return updateGuild(discordGuild);
    }),
  );

const replaceRoles = (discordGuild: DiscordGuild): Effect.Effect<void, never, Database> =>
  Effect.asVoid(
    atomic((db) => [
      db.delete(role).where(eq(role.guildId, discordGuild.id)),
      ...pipe(
        discordGuild.roles,
        Array.map(({ id, name, permissions }) =>
          db.insert(role).values({ id, guildId: discordGuild.id, name, permissions }),
        ),
      ),
    ]),
  );

const syncGuild = (
  botUserId: string,
  guildId: string,
): Effect.Effect<void, DiscordRequestError, Database> =>
  Effect.gen(function* sync() {
    const discordGuild = yield* getGuild(guildId);
    const listing = yield* listChannelsOf({ botUserId, discordGuild });
    const arrival = yield* upsertGuild(discordGuild);
    yield* replaceRoles(discordGuild);
    yield* syncChannels({ discordGuild, ...listing });
    if (arrival === "joined") {
      yield* welcomeGuild({ botUserId, discordGuild, listing });
    }
  });

const eachGuild = (
  guildIds: readonly string[],
  sync: (guildId: string) => Effect.Effect<void, DiscordRequestError, Database>,
): Effect.Effect<void, never, Database> =>
  Effect.forEach(
    guildIds,
    (guildId) =>
      sync(guildId).pipe(
        Effect.catchTag("DiscordRequestError", ({ status }) => logDiscordFailure(status)),
        Effect.annotateLogs({ guildId }),
      ),
    { concurrency: 1, discard: true },
  );

export const syncOneGuild = (guildId: string): Effect.Effect<void, DiscordRequestError, Database> =>
  whenIngestEnabled(
    Effect.gen(function* syncNamedGuild() {
      const botUserId = yield* getBotUserId;
      yield* syncGuild(botUserId, guildId).pipe(Effect.annotateLogs({ guildId }));
    }),
  );

const admitJoinedGuild = (guildId: string): Effect.Effect<void, DiscordRequestError, Database> =>
  reconcileMembership.pipe(
    Effect.flatMap(({ botUserId, fresh }) =>
      eachGuild(
        pipe(
          fresh,
          Array.filter((id) => id === guildId),
        ),
        (id) => syncGuild(botUserId, id),
      ),
    ),
  );

const byKnownGuild = ({
  guildId,
  known,
  unknown,
}: Readonly<{
  guildId: string;
  known: Effect.Effect<void, DiscordRequestError, Database>;
  unknown: Effect.Effect<void, DiscordRequestError, Database>;
}>): Effect.Effect<void, DiscordRequestError, Database> =>
  listGuildIds.pipe(
    Effect.flatMap((stored) =>
      Boolean.match(stored.includes(guildId), {
        onTrue: () => known,
        onFalse: () => unknown,
      }),
    ),
  );

export const syncJoinedGuild = (
  guildId: string,
): Effect.Effect<void, DiscordRequestError, Database> =>
  whenIngestEnabled(
    byKnownGuild({ guildId, known: Effect.void, unknown: admitJoinedGuild(guildId) }),
  );

export const syncKnownGuild = (
  guildId: string,
): Effect.Effect<void, DiscordRequestError, Database> =>
  byKnownGuild({ guildId, known: syncOneGuild(guildId), unknown: Effect.void });
