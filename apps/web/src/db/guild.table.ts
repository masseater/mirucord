import type { ChannelType } from "discord-api-types/v10";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { Overwrite } from "#/permissions";

import { BACKFILLS, BOT_ACCESSES } from "./channel-state.ts";

/** @hime5 web.shared.db.guild-table.guild */
export const guild = sqliteTable("guild", {
  id: text().primaryKey(),
  name: text().notNull(),
  icon: text(),
  ownerId: text().notNull(),
  wrappedKey: text().notNull(),
  joinedAt: integer({ mode: "timestamp_ms" }).notNull(),
});

/** @hime5 web.shared.db.guild-table.role */
export const role = sqliteTable(
  "role",
  {
    id: text().primaryKey(),
    guildId: text()
      .notNull()
      .references(() => guild.id, { onDelete: "cascade" }),
    name: text().notNull().default(""),
    permissions: text().notNull(),
  },
  (table) => [index("role_guild_id_idx").on(table.guildId)],
);

/** @hime5 web.shared.db.guild-table.first-position */
const FIRST_POSITION = 0;

/** @hime5 web.shared.db.guild-table.channel */
export const channel = sqliteTable(
  "channel",
  {
    id: text().primaryKey(),
    guildId: text()
      .notNull()
      .references(() => guild.id, { onDelete: "cascade" }),
    parentId: text(),
    name: text().notNull(),
    type: integer().$type<ChannelType>().notNull(),
    permissionOverwrites: text({ mode: "json" }).$type<readonly Overwrite[]>().notNull(),
    newestMessageId: text(),
    oldestMessageId: text(),
    backfill: text({ enum: BACKFILLS }).notNull().default("pending"),
    botAccess: text({ enum: BOT_ACCESSES }).notNull().default("readable"),
    hiddenAt: integer(),
    botPost: text({ enum: ["allowed", "denied"] })
      .notNull()
      .default("allowed"),
    position: integer().notNull().default(FIRST_POSITION),
    archive: text({ enum: ["open", "archived"] })
      .notNull()
      .default("open"),
  },
  (table) => [index("channel_guild_id_idx").on(table.guildId)],
);

/** @hime5 web.shared.db.guild-table.ingest-consent */
export const ingestConsent = sqliteTable("ingest_consent", {
  guildId: text()
    .primaryKey()
    .references(() => guild.id, { onDelete: "cascade" }),
  grantedBy: text().notNull(),
  grantedAt: integer({ mode: "timestamp_ms" }).notNull(),
  noticeChannelId: text().notNull(),
  state: text({ enum: ["granted", "withdrawing"] })
    .notNull()
    .default("granted"),
});

/** @hime5 web.shared.db.guild-table.guild-consent */
export type GuildConsent = (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
