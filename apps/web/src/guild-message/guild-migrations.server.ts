import { drizzle } from "drizzle-orm/durable-sqlite";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import { Array, pipe, Record, String as Str } from "effect";

/** @hime5 web.shared.guild-message.api.guild-migrations-server.migration-files */
const MIGRATION_FILES: Readonly<Record<string, string>> = import.meta.glob(
  "/drizzle-guild/*/migration.sql",
  { query: "?raw", import: "default", eager: true },
);

/** @hime5 web.shared.guild-message.api.guild-migrations-server.folder-from-end */
const FOLDER_FROM_END = -2;

/** @hime5 web.shared.guild-message.api.guild-migrations-server.guild-migrations */
const GUILD_MIGRATIONS: Readonly<Record<string, string>> = Record.fromEntries(
  pipe(
    Record.toEntries(MIGRATION_FILES),
    Array.map(([path, query]) => [pipe(path, Str.split("/")).at(FOLDER_FROM_END) ?? path, query]),
  ),
);

export const migrateGuild = (db: DrizzleSqliteDODatabase): void => {
  migrate(db, { migrations: GUILD_MIGRATIONS });
};

export const openGuild = (storage: DurableObjectStorage): DrizzleSqliteDODatabase => {
  const db = drizzle(storage);
  migrateGuild(db);
  return db;
};
