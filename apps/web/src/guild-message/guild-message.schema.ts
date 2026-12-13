import { isNull } from "drizzle-orm";
import { customType, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { Array } from "effect";

const tokenColumn = customType<{ data: readonly number[]; driverData: Uint8Array }>({
  dataType: () => "blob",
  toDriver: (tokens) => new Uint8Array(Uint32Array.from(Array.dedupe(tokens)).buffer),
  fromDriver: (blob) => Array.fromIterable(new Uint32Array(Uint8Array.from(blob).buffer)),
});

const bytesColumn = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "blob",
  toDriver: (bytes) => bytes,
  fromDriver: (blob) => blob,
});

/** @hime5 web.shared.guild-message.model.guild-message-schema.unpublished */
const UNPUBLISHED = 0;

/** @hime5 web.shared.guild-message.model.guild-message-schema.guild-message */
export const guildMessage = sqliteTable(
  "message",
  {
    seq: integer().primaryKey({ autoIncrement: true }),
    id: text().notNull().unique(),
    channelId: text().notNull(),
    authorId: text().notNull(),
    sealed: text().notNull(),
    createdAt: integer().notNull(),
    editedAt: integer(),
    describedWith: text(),
    phrases: text().$type<"pending" | "extracted">().notNull().default("pending"),
    tokens: tokenColumn(),
    version: integer().notNull().default(UNPUBLISHED),
    vector: bytesColumn(),
    vectorAt: integer(),
  },
  (table) => [
    index("message_author_created_idx").on(table.authorId, table.createdAt),
    index("message_channel_created_idx").on(table.channelId, table.createdAt),
    index("message_phrases_created_idx").on(table.phrases, table.createdAt),
    index("message_created_idx").on(table.createdAt),
    index("message_version_idx").on(table.version),
    index("message_unembedded_idx").on(table.createdAt).where(isNull(table.vector)),
    index("message_vector_at_idx").on(table.vectorAt),
    index("message_untokenized_idx").on(table.id).where(isNull(table.tokens)),
  ],
);

/** @hime5 web.shared.guild-message.model.guild-message-schema.bound-limit */
export const BOUND_LIMIT = 90;

/** @hime5 web.shared.guild-message.model.guild-message-schema.tracked-columns */
export const TRACKED_COLUMNS = {
  id: guildMessage.id,
  createdAt: guildMessage.createdAt,
  version: guildMessage.version,
};

/** @hime5 web.shared.guild-message.model.guild-message-schema.sealed-columns */
export const SEALED_COLUMNS = {
  id: guildMessage.id,
  channelId: guildMessage.channelId,
  sealed: guildMessage.sealed,
  createdAt: guildMessage.createdAt,
  editedAt: guildMessage.editedAt,
};

/** @hime5 web.shared.guild-message.model.guild-message-schema.vector-centroid */
export const vectorCentroid = sqliteTable("vector_centroid", {
  segment: text().primaryKey(),
  through: integer().notNull(),
  sealed: bytesColumn().notNull(),
});

/** @hime5 web.shared.guild-message.model.guild-message-schema.vector-centroid-file */
export const vectorCentroidFile = sqliteTable("vector_centroid_file", {
  id: integer().primaryKey(),
  stamp: integer().notNull(),
});

/** @hime5 web.shared.guild-message.model.guild-message-schema.vector-build */
export const vectorBuild = sqliteTable("vector_build", {
  id: integer().primaryKey(),
  segment: text().notNull(),
  builtAt: integer().notNull(),
  through: integer().notNull(),
  centroids: bytesColumn().notNull(),
  assigned: bytesColumn().notNull(),
  next: integer().notNull(),
});
