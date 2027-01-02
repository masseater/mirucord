import { inArray } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
import type { SealedEntry } from "#/guild-message/search-files/index.server.ts";

const sealedEntries = (ids: readonly string[]): InGuild<readonly SealedEntry[]> =>
  inChunks(ids, (chunk) =>
    guildQuery((db) =>
      db
        .select({
          id: guildMessage.id,
          channelId: guildMessage.channelId,
          sealed: guildMessage.sealed,
          createdAt: guildMessage.createdAt,
          editedAt: guildMessage.editedAt,
        })
        .from(guildMessage)
        .where(inArray(guildMessage.id, [...chunk])),
    ),
  ).pipe(
    Effect.map((rows) => {
      const byId = new Map(
        pipe(
          rows,
          Array.map((row) => [row.id, row]),
        ),
      );
      return pipe(
        ids,
        Array.flatMap((id) => Option.toArray(Option.fromUndefinedOr(byId.get(id)))),
      );
    }),
  );

const changedSince = (ids: readonly string[], built: number): InGuild<readonly number[]> =>
  inChunks(ids, (chunk) =>
    guildQuery((db) =>
      db
        .select({ id: guildMessage.id, version: guildMessage.version })
        .from(guildMessage)
        .where(inArray(guildMessage.id, [...chunk])),
    ),
  ).pipe(
    Effect.map((versions) => {
      const current = new Map(
        pipe(
          versions,
          Array.map(({ id, version }) => [id, version]),
        ),
      );
      return pipe(
        ids,
        Array.flatMap((id, ordinal) =>
          Array.filter([ordinal], () =>
            Option.match(Option.fromUndefinedOr(current.get(id)), {
              onNone: () => true,
              onSome: (version) => version > built,
            }),
          ),
        ),
      );
    }),
  );

/** @hime5 web.shared.guild-message.api.search-rows-server.search-rows */
export type SearchRows = Readonly<{
  entries: (ids: readonly string[]) => InGuild<readonly SealedEntry[]>;
  changedSince: (ids: readonly string[], built: number) => InGuild<readonly number[]>;
}>;

export const searchRows: SearchRows = { entries: sealedEntries, changedSince };
