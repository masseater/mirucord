import { and, count, eq, gte, inArray, lte, min } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option } from "effect";

import { inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
import type { TrackedRow } from "#/guild-message/store-types.ts";

/** @hime5 web.shared.guild-message.api.store-types.authored-message */
export type AuthoredMessage = Readonly<{ id: string; authorId: string }>;

/** @hime5 web.shared.guild-message.api.store-types.channel-count */
export type ChannelCount = Readonly<{ channelId: string; messages: number }>;

/** @hime5 web.shared.guild-message.api.store-types.channel-oldest */
export type ChannelOldest = Readonly<{ channelId: string; oldest: number }>;

/** @hime5 web.shared.guild-message.api.store-types.created-range */
export type CreatedRange = Readonly<{ from: number | null; upTo: number | null }>;

/** @hime5 web.shared.guild-message.api.store-types.stored-state */
export type StoredState = Readonly<{
  id: string;
  editedAt: number | null;
  describedWith: string | null;
}>;

const boundsOf = ({ from, upTo }: CreatedRange): readonly SQL[] => {
  const lower = Option.map(Option.fromNullOr(from), (time) => gte(guildMessage.createdAt, time));
  const upper = Option.map(Option.fromNullOr(upTo), (time) => lte(guildMessage.createdAt, time));
  return [...Option.toArray(lower), ...Option.toArray(upper)];
};

/** @hime5 web.shared.guild-message.api.message-queries-server.light-columns */
const LIGHT_COLUMNS = {
  id: guildMessage.id,
  authorId: guildMessage.authorId,
  createdAt: guildMessage.createdAt,
  editedAt: guildMessage.editedAt,
  describedWith: guildMessage.describedWith,
  version: guildMessage.version,
};

/** @hime5 web.shared.guild-message.api.message-queries-server.light-row */
type LightRow = Readonly<{
  id: string;
  authorId: string;
  createdAt: number;
  editedAt: number | null;
  describedWith: string | null;
  version: number;
}>;

const lightRows = (ids: readonly string[]): InGuild<readonly LightRow[]> =>
  inChunks(ids, (chunk) =>
    guildQuery((db) =>
      db
        .select(LIGHT_COLUMNS)
        .from(guildMessage)
        .where(inArray(guildMessage.id, [...chunk])),
    ),
  );

const projectLight =
  <Projected>(project: (row: LightRow) => Projected) =>
  (ids: readonly string[]): InGuild<readonly Projected[]> =>
    lightRows(ids).pipe(Effect.map(Array.map(project)));

export const trackedRows = projectLight(({ id, createdAt, version }): TrackedRow => ({
  id,
  createdAt,
  version,
}));

export const storedStates = projectLight(({ id, editedAt, describedWith }): StoredState => ({
  id,
  editedAt,
  describedWith,
}));

export const idsInChannel = (
  channelId: string,
  ids: readonly string[],
): InGuild<readonly string[]> => {
  const inChannel = eq(guildMessage.channelId, channelId);
  return inChunks(ids, (chunk) =>
    guildQuery((db) =>
      db
        .select({ id: guildMessage.id })
        .from(guildMessage)
        .where(and(inChannel, inArray(guildMessage.id, [...chunk]))),
    ),
  ).pipe(Effect.map(Array.map(({ id }) => id)));
};

export const idsBetween = (channelId: string, range: CreatedRange): InGuild<readonly string[]> => {
  const conditions = [eq(guildMessage.channelId, channelId), ...boundsOf(range)];
  return guildQuery((db) =>
    db
      .select({ id: guildMessage.id })
      .from(guildMessage)
      .where(and(...conditions)),
  ).pipe(Effect.map(Array.map(({ id }) => id)));
};

export const countsByChannel = (channelIds: readonly string[]): InGuild<readonly ChannelCount[]> =>
  inChunks(channelIds, (chunk) =>
    guildQuery((db) =>
      db
        .select({ channelId: guildMessage.channelId, messages: count() })
        .from(guildMessage)
        .where(inArray(guildMessage.channelId, [...chunk]))
        .groupBy(guildMessage.channelId),
    ),
  );

export const oldestByChannel = (channelIds: readonly string[]): InGuild<readonly ChannelOldest[]> =>
  inChunks(channelIds, (chunk) =>
    guildQuery((db) =>
      db
        .select({ channelId: guildMessage.channelId, oldest: min(guildMessage.createdAt) })
        .from(guildMessage)
        .where(inArray(guildMessage.channelId, [...chunk]))
        .groupBy(guildMessage.channelId),
    ),
  ).pipe(
    Effect.map(
      Array.flatMap(({ channelId, oldest }) =>
        Option.fromNullOr(oldest).pipe(
          Option.map((createdAt) => ({ channelId, oldest: createdAt })),
          Option.toArray,
        ),
      ),
    ),
  );

export const authorsOf = (ids: readonly string[]): InGuild<readonly AuthoredMessage[]> =>
  lightRows(ids).pipe(Effect.map(Array.map(({ id, authorId }) => ({ id, authorId }))));

export { byAuthor } from "./author-queries.server.ts";
export type { AuthorPage } from "./author-queries.server.ts";
