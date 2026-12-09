import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.phrase-stats-schema.phrase-stats */
export const phraseStats = sqliteTable("phrase_stats", {
  visibility: text().primaryKey(),
  body: text().notNull(),
  written: integer().notNull(),
  computedAt: integer().notNull(),
});

/** @hime5 web.shared.guild-message.model.phrase-stats-schema.phrase-ledger */
export const phraseLedger = sqliteTable("phrase_ledger", {
  id: integer().primaryKey(),
  guildId: text(),
  written: integer().notNull(),
  generation: integer().notNull(),
  backfillRequestedAt: integer().notNull(),
});
