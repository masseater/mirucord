import { Array, Effect, Option, pipe } from "effect";

import { searchMessages } from "#/shared/guild-message/api/search-messages.server";
import type { IndexedMessage } from "#/shared/guild-message/index.server";

/** @hime5 web.test.shared.guild-message.api.search-publish-support.channel */
export const CHANNEL = "600";
/** @hime5 web.test.shared.guild-message.api.search-publish-support.author */
const AUTHOR = "701";
/** @hime5 web.test.shared.guild-message.api.search-publish-support.first-at */
export const FIRST_AT = 1_790_000_000_000;
/** @hime5 web.test.shared.guild-message.api.search-publish-support.word */
export const WORD = 7;
/** @hime5 web.test.shared.guild-message.api.search-publish-support.batch */
export const BATCH = 500;
/** @hime5 web.test.shared.guild-message.api.search-publish-support.first-page */
const FIRST_PAGE = 0;
/** @hime5 web.test.shared.guild-message.api.search-publish-support.page */
export const PAGE = 5;
/** @hime5 web.test.shared.guild-message.api.search-publish-support.first */
export const FIRST = 1;

/** @hime5 web.test.shared.guild-message.api.search-publish-support.seed */
export type Seed = Readonly<{ index: number; tokens: readonly number[]; channelId?: string }>;

export const messageAt = ({ index, tokens, channelId = CHANNEL }: Seed): IndexedMessage => ({
  row: {
    id: `${FIRST_AT + index}`,
    channelId,
    authorId: AUTHOR,
    sealed: `sealed-${index}`,
    createdAt: FIRST_AT + index,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
  },
  tokens,
  phrases: { status: "pending" },
});

/** @hime5 web.test.shared.guild-message.api.search-publish-support.found */
export type Found = Readonly<{ total: number; ids: readonly string[] }>;

/** @hime5 web.test.shared.guild-message.api.search-publish-support.query */
export type Query = Readonly<{
  guildId: string;
  tokens: readonly number[];
  offset?: number;
  limit?: number;
  channelIds?: readonly string[];
}>;

export const find = ({
  guildId,
  tokens,
  offset = FIRST_PAGE,
  limit = PAGE,
  channelIds = [CHANNEL],
}: Query): Effect.Effect<Found> =>
  searchMessages({ guildId, tokens, channelIds, offset, limit }).pipe(
    Effect.map(({ total, entries }) => ({
      total,
      ids: pipe(
        entries,
        Array.map(({ id }) => id),
      ),
    })),
  );

export const totalOf = (query: Query): Effect.Effect<number> =>
  find(query).pipe(Effect.map(({ total }) => total));

export const idOf = (index: number): string => `${FIRST_AT + index}`;
