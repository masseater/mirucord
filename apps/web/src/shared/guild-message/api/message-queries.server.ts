import { and, count, eq, gte, inArray, lte, min } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Option, pipe } from "effect";

import { authorQueries } from "#/shared/guild-message/api/author-queries.server";
import { inChunks } from "#/shared/guild-message/api/bound-chunks.server";
import type {
  AuthoredMessage,
  AuthorPage,
  ChannelCount,
  ChannelOldest,
  CreatedRange,
  SealedMessage,
  StoredState,
  TrackedRow,
} from "#/shared/guild-message/api/store-types";
import { guildMessage } from "#/shared/guild-message/model/guild-message.schema";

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

const lightRows = (db: DrizzleSqliteDODatabase, ids: readonly string[]): readonly LightRow[] =>
  inChunks(ids, (chunk) =>
    db
      .select(LIGHT_COLUMNS)
      .from(guildMessage)
      .where(inArray(guildMessage.id, [...chunk]))
      .all(),
  );

const projectLight =
  <Projected>(project: (row: LightRow) => Projected) =>
  (db: DrizzleSqliteDODatabase, ids: readonly string[]): readonly Projected[] =>
    pipe(lightRows(db, ids), Array.map(project));

const trackedRows = projectLight(({ id, createdAt, version }): TrackedRow => ({
  id,
  createdAt,
  version,
}));

const storedStates = projectLight(({ id, editedAt, describedWith }): StoredState => ({
  id,
  editedAt,
  describedWith,
}));

const idsInChannelOf = (
  db: DrizzleSqliteDODatabase,
  channelId: string,
  ids: readonly string[],
): readonly string[] => {
  const inChannel = eq(guildMessage.channelId, channelId);
  return pipe(
    inChunks(ids, (chunk) =>
      db
        .select({ id: guildMessage.id })
        .from(guildMessage)
        .where(and(inChannel, inArray(guildMessage.id, [...chunk])))
        .all(),
    ),
    Array.map(({ id }) => id),
  );
};

const idsBetweenOf = (
  db: DrizzleSqliteDODatabase,
  channelId: string,
  range: CreatedRange,
): readonly string[] => {
  const conditions = [eq(guildMessage.channelId, channelId), ...boundsOf(range)];
  const rows = db
    .select({ id: guildMessage.id })
    .from(guildMessage)
    .where(and(...conditions))
    .all();
  return pipe(
    rows,
    Array.map(({ id }) => id),
  );
};

const countsByChannel = (
  db: DrizzleSqliteDODatabase,
  channelIds: readonly string[],
): readonly ChannelCount[] =>
  inChunks(channelIds, (chunk) =>
    db
      .select({ channelId: guildMessage.channelId, messages: count() })
      .from(guildMessage)
      .where(inArray(guildMessage.channelId, [...chunk]))
      .groupBy(guildMessage.channelId)
      .all(),
  );

const oldestByChannel = (
  db: DrizzleSqliteDODatabase,
  channelIds: readonly string[],
): readonly ChannelOldest[] =>
  pipe(
    inChunks(channelIds, (chunk) =>
      db
        .select({ channelId: guildMessage.channelId, oldest: min(guildMessage.createdAt) })
        .from(guildMessage)
        .where(inArray(guildMessage.channelId, [...chunk]))
        .groupBy(guildMessage.channelId)
        .all(),
    ),
    Array.flatMap(({ channelId, oldest }) =>
      Option.toArray(
        Option.map(Option.fromNullOr(oldest), (createdAt) => ({ channelId, oldest: createdAt })),
      ),
    ),
  );

const authorsOf = (
  db: DrizzleSqliteDODatabase,
  ids: readonly string[],
): readonly AuthoredMessage[] =>
  pipe(
    lightRows(db, ids),
    Array.map(({ id, authorId }) => ({ id, authorId })),
  );

/** @hime5 web.shared.guild-message.api.message-queries-server.message-queries */
export type MessageQueries = Readonly<{
  tracked: (ids: readonly string[]) => readonly TrackedRow[];
  stored: (ids: readonly string[]) => readonly StoredState[];
  idsInChannel: (channelId: string, ids: readonly string[]) => readonly string[];
  idsBetween: (channelId: string, range: CreatedRange) => readonly string[];
  countByChannel: (channelIds: readonly string[]) => readonly ChannelCount[];
  oldestByChannel: (channelIds: readonly string[]) => readonly ChannelOldest[];
  authors: (ids: readonly string[]) => readonly AuthoredMessage[];
  byAuthor: (page: AuthorPage) => readonly SealedMessage[];
}>;

export const messageQueries = (db: DrizzleSqliteDODatabase): MessageQueries => ({
  tracked: (ids) => trackedRows(db, ids),
  stored: (ids) => storedStates(db, ids),
  idsInChannel: (channelId, ids) => idsInChannelOf(db, channelId, ids),
  idsBetween: (channelId, range) => idsBetweenOf(db, channelId, range),
  countByChannel: (channelIds) => countsByChannel(db, channelIds),
  oldestByChannel: (channelIds) => oldestByChannel(db, channelIds),
  authors: (ids) => authorsOf(db, ids),
  byAuthor: authorQueries(db),
});
