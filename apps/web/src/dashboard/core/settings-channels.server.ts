import type { ChannelType } from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { CATEGORY_TYPES } from "#/discord";
import type { ChannelKind } from "#/discord";
import { forumRowOf, ingestOf, kindOf, LISTED_TYPES } from "#/guild-ingest";
import type { ChannelIngest, IngestRow, ConsentScope } from "#/guild-ingest";

import { inDiscordOrder } from "./channel-order.ts";

/** @hime5 web.shared.dashboard.settings-channels-server.uncategorized */
const UNCATEGORIZED = "";

/** @hime5 web.shared.dashboard.settings-channels-server.settings-channel */
export type SettingsChannel =
  | Readonly<{
      kind: Exclude<ChannelKind, "forum">;
      id: string;
      name: string;
      categoryId: string;
      ingest: ChannelIngest;
      botPost: (typeof channel.$inferSelect)["botPost"];
    }>
  | Readonly<{
      kind: "forum";
      id: string;
      name: string;
      categoryId: string;
      ingest: ChannelIngest;
      botPost: (typeof channel.$inferSelect)["botPost"];
      posts: number;
    }>;

/** @hime5 web.shared.dashboard.settings-channels-server.settings-category */
export type SettingsCategory = Readonly<{ id: string; name: string }>;

/** @hime5 web.shared.dashboard.settings-channels-server.stored-row */
type StoredRow = IngestRow &
  Readonly<{
    id: string;
    name: string;
    type: ChannelType;
    position: number;
    parentId: string | null;
    botPost: (typeof channel.$inferSelect)["botPost"];
  }>;

/** @hime5 web.shared.dashboard.settings-channels-server.settings-channels */
export type SettingsChannels = Readonly<{
  categories: readonly SettingsCategory[];
  channels: readonly SettingsChannel[];
}>;

const settingsChannelOf = (
  scope: ConsentScope,
  row: StoredRow,
  rows: readonly StoredRow[],
): SettingsChannel => {
  const kind = kindOf(row.type);
  const base = {
    id: row.id,
    name: row.name,
    categoryId: Option.getOrElse(Option.fromNullOr(row.parentId), () => UNCATEGORIZED),
    botPost: row.botPost,
  };
  if (kind !== "forum") {
    return { ...base, kind, ingest: ingestOf(scope, row) };
  }
  const posts = pipe(
    rows,
    Array.filter(({ parentId }) => parentId === row.id),
  );
  return {
    ...base,
    kind,
    ingest: ingestOf(scope, forumRowOf(row, posts)),
    posts: posts.length,
  };
};

export const loadChannels = ({
  guildId,
  scope,
}: Readonly<{ guildId: string; scope: ConsentScope }>): Effect.Effect<
  SettingsChannels,
  never,
  Database
> =>
  query((db) =>
    db
      .select({
        id: channel.id,
        name: channel.name,
        type: channel.type,
        position: channel.position,
        parentId: channel.parentId,
        newest: channel.newestMessageId,
        backfill: channel.backfill,
        botAccess: channel.botAccess,
        botPost: channel.botPost,
      })
      .from(channel)
      .where(eq(channel.guildId, guildId)),
  ).pipe(
    Effect.map((rows) => ({
      categories: pipe(
        rows,
        Array.filter(({ type }) => CATEGORY_TYPES.has(type)),
        inDiscordOrder,
        Array.map(({ id, name }) => ({ id, name })),
      ),
      channels: pipe(
        rows,
        Array.filter(({ type }) => LISTED_TYPES.has(type)),
        inDiscordOrder,
        Array.map((row) => settingsChannelOf(scope, row, rows)),
      ),
    })),
  );
