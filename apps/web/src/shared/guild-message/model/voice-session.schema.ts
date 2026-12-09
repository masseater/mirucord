import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** @hime5 web.shared.guild-message.model.voice-session-schema.precisions */
export const PRECISIONS = ["exact", "noLaterThan"] as const;

/** @hime5 web.shared.guild-message.model.voice-session-schema.voice-session */
export const voiceSession = sqliteTable(
  "voice_session",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: text().notNull(),
    channelId: text().notNull(),
    joinedAt: integer().notNull(),
    joinPrecision: text({ enum: PRECISIONS }).notNull(),
    leftAt: integer(),
    leavePrecision: text({ enum: PRECISIONS }),
  },
  (table) => [
    index("voice_session_user_idx").on(table.userId, table.leftAt),
    index("voice_session_joined_idx").on(table.joinedAt),
  ],
);
