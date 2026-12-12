import { Array, Effect } from "effect";

import { rowChunks } from "./bound-chunks.server.ts";
import { erasedAuthor } from "./erased-author.schema.ts";
import { guildQuery } from "./guild-database.server.ts";
import type { GuildDatabase } from "./guild-database.server.ts";

/** @hime5 web.shared.guild-message.api.erased-authors-server.erased-author */
export type ErasedAuthor = Readonly<{ id: string }>;

export const erasedAuthorList: Effect.Effect<readonly ErasedAuthor[], never, GuildDatabase> =
  guildQuery((db) => db.select().from(erasedAuthor));

export const erasedAuthorIds: Effect.Effect<readonly string[], never, GuildDatabase> =
  erasedAuthorList.pipe(Effect.map(Array.map(({ id }) => id)));

export const eraseAuthorId = (authorId: string): Effect.Effect<void, never, GuildDatabase> =>
  guildQuery((db) => db.insert(erasedAuthor).values({ id: authorId }).onConflictDoNothing());

export const restoreErasedAuthors = (
  authors: readonly ErasedAuthor[],
): Effect.Effect<void, never, GuildDatabase> =>
  Effect.forEach(
    rowChunks(authors),
    (chunk) => guildQuery((db) => db.insert(erasedAuthor).values([...chunk])),
    { concurrency: 1, discard: true },
  );
