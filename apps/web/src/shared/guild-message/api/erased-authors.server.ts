import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, pipe } from "effect";

import { rowChunks } from "#/shared/guild-message/api/bound-chunks.server";
import { erasedAuthor } from "#/shared/guild-message/model/erased-author.schema";

/** @hime5 web.shared.guild-message.api.erased-authors-server.erased-author */
export type ErasedAuthor = Readonly<{ id: string }>;

/** @hime5 web.shared.guild-message.api.erased-authors-server.erased-authors */
export type ErasedAuthors = Readonly<{
  list: () => readonly ErasedAuthor[];
  ids: () => readonly string[];
  add: (authorId: string) => void;
  restore: (authors: readonly ErasedAuthor[]) => void;
}>;

export const erasedAuthors = (db: DrizzleSqliteDODatabase): ErasedAuthors => ({
  list: () => db.select().from(erasedAuthor).all(),
  ids: () =>
    pipe(
      db.select().from(erasedAuthor).all(),
      Array.map(({ id }) => id),
    ),
  add: (authorId): void => {
    db.insert(erasedAuthor).values({ id: authorId }).onConflictDoNothing().run();
  },
  restore: (authors): void => {
    for (const chunk of rowChunks(authors)) {
      db.insert(erasedAuthor)
        .values([...chunk])
        .run();
    }
  },
});
