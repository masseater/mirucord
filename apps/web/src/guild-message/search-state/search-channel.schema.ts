import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.search-segment-schema.search-channel */
export const searchChannel = sqliteTable("search_channel", {
  id: text().primaryKey(),
  position: integer().notNull().unique(),
});
