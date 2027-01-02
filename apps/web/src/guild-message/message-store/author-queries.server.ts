import { and, desc, eq, lt } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { guildMessage, SEALED_COLUMNS } from "#/guild-message/guild-message.schema.ts";
import type { SealedMessage } from "#/guild-message/store-types.ts";

/** @hime5 web.shared.guild-message.api.store-types.author-page */
export type AuthorPage = Readonly<{
  authorId: string;
  channelIds: readonly string[];
  before: string | null;
  limit: number;
}>;

/** @hime5 web.shared.guild-message.api.author-queries-server.author-page */
const AUTHOR_PAGE = 200;

/** @hime5 web.shared.guild-message.api.author-queries-server.cursor */
type Cursor = Readonly<{ olderThan: Option.Option<number>; found: readonly SealedMessage[] }>;

const authoredAt = ({
  authorId,
  id,
}: Readonly<{ authorId: string; id: string }>): Effect.Effect<
  Option.Option<number>,
  never,
  GuildDatabase
> =>
  guildQuery((db) =>
    db
      .select({ createdAt: guildMessage.createdAt })
      .from(guildMessage)
      .where(and(eq(guildMessage.id, id), eq(guildMessage.authorId, authorId)))
      .get(),
  ).pipe(
    Effect.map((found) =>
      pipe(
        Option.fromUndefinedOr(found),
        Option.map(({ createdAt }) => createdAt),
      ),
    ),
  );

const authorPage = ({
  authorId,
  olderThan,
}: Readonly<{ authorId: string; olderThan: Option.Option<number> }>): Effect.Effect<
  readonly SealedMessage[],
  never,
  GuildDatabase
> => {
  const older = pipe(
    olderThan,
    Option.map((createdAt) => lt(guildMessage.createdAt, createdAt)),
  );
  return guildQuery((db) =>
    db
      .select(SEALED_COLUMNS)
      .from(guildMessage)
      .where(and(eq(guildMessage.authorId, authorId), ...Option.toArray(older)))
      .orderBy(desc(guildMessage.createdAt))
      .limit(AUTHOR_PAGE),
  );
};

export const byAuthor = (
  request: AuthorPage,
): Effect.Effect<readonly SealedMessage[], never, GuildDatabase> => {
  const visible = new Set(request.channelIds);
  const collect = (cursor: Cursor): Effect.Effect<readonly SealedMessage[], never, GuildDatabase> =>
    authorPage({ authorId: request.authorId, olderThan: cursor.olderThan }).pipe(
      Effect.flatMap((page) => {
        const found = [
          ...cursor.found,
          ...pipe(
            page,
            Array.filter(({ channelId }) => visible.has(channelId)),
          ),
        ];
        const last = Array.last(page);
        if (found.length >= request.limit || page.length < AUTHOR_PAGE || Option.isNone(last)) {
          return Effect.succeed(Array.take(found, request.limit));
        }
        return collect({
          olderThan: pipe(
            last,
            Option.map(({ createdAt }) => createdAt),
          ),
          found,
        });
      }),
    );
  const start = Option.fromNullOr(request.before).pipe(
    Option.map((id) => authoredAt({ authorId: request.authorId, id })),
    Effect.transposeOption,
    Effect.map(Option.flatten),
  );
  return start.pipe(Effect.flatMap((olderThan) => collect({ olderThan, found: [] })));
};
