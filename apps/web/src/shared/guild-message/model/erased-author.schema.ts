import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.erased-author-schema.erased-author */
export const erasedAuthor = sqliteTable("erased_author", {
  id: text().primaryKey(),
});
