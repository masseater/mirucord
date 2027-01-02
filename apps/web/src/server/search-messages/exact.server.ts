import { Array, Effect, pipe } from "effect";

import { openSearchKey } from "#/crypto/index.server";
import {
  containsQuery,
  openStored,
  queryTokens,
  searchableTexts,
  searchMessages,
} from "#/guild-message/index.server";
import type { MessageView } from "#/guild-message/index.server";
import { CONSENT } from "#/scope";
import type { GuildScope } from "#/scope/index.server";

/** @hime5 web.features.search-messages.api.exact-server.find-request */
export type FindRequest = Readonly<{
  scope: GuildScope;
  query: string;
  channelIds: readonly string[];
  limit: number;
  offset: number;
}>;

/** @hime5 web.features.search-messages.api.exact-server.found-messages */
export type FoundMessages = Readonly<{ total: number; messages: readonly MessageView[] }>;

const NOTHING_FOUND: FoundMessages = { total: 0, messages: [] };

export const findMessages = (request: FindRequest): Effect.Effect<FoundMessages> => {
  const { guildId, wrappedKey, consent } = request.scope.guild;
  if (consent !== CONSENT.consented) {
    return Effect.succeed(NOTHING_FOUND);
  }
  return openSearchKey(wrappedKey).pipe(
    Effect.flatMap((key) => queryTokens({ key, query: request.query })),
    Effect.flatMap((tokens) =>
      searchMessages({
        guildId,
        tokens,
        channelIds: request.channelIds,
        offset: request.offset,
        limit: request.limit,
      }),
    ),
    Effect.flatMap(({ total, entries }) =>
      openStored({ scope: request.scope, stored: entries }).pipe(
        Effect.map((views) => ({
          total,
          messages: pipe(
            views,
            Array.filter((view) =>
              containsQuery({ texts: searchableTexts(view), query: request.query }),
            ),
          ),
        })),
      ),
    ),
  );
};
