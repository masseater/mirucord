import { SqliteClient } from "@effect/sql-sqlite-do";
import type { EffectDrizzleQueryError } from "drizzle-orm/effect-core";
import { DefaultServices, make } from "drizzle-orm/effect-sqlite-do";
import type { EffectSQLiteDoDatabase } from "drizzle-orm/effect-sqlite-do";
import { migrate } from "drizzle-orm/effect-sqlite-do/migrator";
import { Context, Effect, Layer } from "effect";

import guild from "./generated/migrations.js";

/** @hime5 web.shared.guild-message.api.guild-database-server.guild-migrations */
export const GUILD_MIGRATIONS = guild.migrations;

/**
 * @hime5 web.shared.guild-message.api.guild-database-server.guild-drizzle
 * @internal
 */
export type GuildDrizzle = EffectSQLiteDoDatabase;

export class GuildDatabase extends Context.Service<GuildDatabase, GuildDrizzle>()(
  "web/guild-message/guild-database.server/GuildDatabase",
) {}

export type InGuild<Success> = Effect.Effect<Success, never, GuildDatabase>;

export const guildQuery = Effect.fnUntraced(function* guildQuery<Row>(
  run: (db: GuildDrizzle) => Effect.Effect<Row, EffectDrizzleQueryError>,
) {
  const db = yield* GuildDatabase;
  return yield* run(db).pipe(Effect.orDie);
});

const migrated = (db: GuildDrizzle): Effect.Effect<void> =>
  migrate(db, { migrations: { ...GUILD_MIGRATIONS } }).pipe(Effect.orDie);

export const migrateGuild = Effect.fnUntraced(function* migrateGuild() {
  const db = yield* GuildDatabase;
  yield* migrated(db);
});

export const atomicGuild = Effect.fnUntraced(function* atomicGuild<Success, Requirement>(
  effect: Effect.Effect<Success, never, Requirement>,
) {
  const db = yield* GuildDatabase;
  return yield* db.transaction(() => effect).pipe(Effect.orDie);
});

export const guildDatabaseLayer = (storage: DurableObjectStorage): Layer.Layer<GuildDatabase> =>
  Layer.effect(GuildDatabase, make({})).pipe(
    Layer.provide(SqliteClient.layer({ storage })),
    Layer.provide(DefaultServices),
  );
