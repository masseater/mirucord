import { integer, sqliteTable } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.guild-message-schema.vector-centroid-file */
export const vectorCentroidFile = sqliteTable("vector_centroid_file", {
  id: integer().primaryKey(),
  stamp: integer().notNull(),
});
