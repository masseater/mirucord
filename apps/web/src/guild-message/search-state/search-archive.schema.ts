import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.search-segment-schema.archive-piece */
export type ArchivePiece = Readonly<{
  name: string;
  offset: number;
  count: number;
  shards: number;
}>;

/** @hime5 web.shared.guild-message.model.search-segment-schema.search-archive */
export const searchArchive = sqliteTable("search_archive", {
  name: text().primaryKey(),
  status: text({ enum: ["live", "building"] }).notNull(),
  shards: integer().notNull(),
  count: integer().notNull(),
  pieces: text({ mode: "json" }).$type<readonly ArchivePiece[]>().notNull(),
  sources: text({ mode: "json" }).$type<readonly string[]>().notNull(),
  nextShard: integer().notNull(),
});
