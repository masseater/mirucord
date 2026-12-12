import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, guild, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore, queryTokens, searchMessages } from "#/guild-message/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";

/** @hime5 web.test.shared.lib.test-support.guild-messages-support.owner */
const OWNER = "901";
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.text-channel */
export const TEXT_CHANNEL = ChannelType.GuildText;
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.seeded-at */
const SEEDED_AT = DateTime.toEpochMillis(SEEDED);
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.read-limit */
const READ_LIMIT = 200;
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.search-limit */
const SEARCH_LIMIT = 200;
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.unbounded */
const UNBOUNDED = Option.getOrNull(Option.none<number>());
/** @hime5 web.test.shared.lib.test-support.guild-messages-support.newest */
const NEWEST = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.shared.lib.test-support.guild-messages-support.guild-channel */
export type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

export const storedMessage = (
  row: Pick<StoredRow, "id" | "channelId"> & Partial<StoredRow>,
): IndexedMessage => ({
  row: {
    authorId: OWNER,
    sealed: "sealed",
    createdAt: SEEDED_AT,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
    ...row,
  },
  tokens: [],
  phrases: { status: "pending" },
});

export const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

export const storedIdsIn = ({
  guildId,
  channelId,
}: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).idsBetween(channelId, { from: UNBOUNDED, upTo: UNBOUNDED }),
  );

export const sealedIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).read(channelId, { before: NEWEST, limit: READ_LIMIT }),
  ).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ sealed }) => sealed),
      ),
    ),
  );

export const describedWithOf = ({
  guildId,
  id,
}: Readonly<{ guildId: string; id: string }>): Effect.Effect<readonly (string | null)[]> =>
  Effect.promise(() => guildStore(guildId).stored([id])).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ describedWith }) => describedWith),
      ),
    ),
  );

export const candidateIds = ({
  guildId,
  channelId,
  searchKey,
  query,
}: GuildChannel & Readonly<{ searchKey: CryptoKey; query: string }>): Effect.Effect<
  readonly string[]
> =>
  Effect.promise(() => guildStore(guildId).publish()).pipe(
    Effect.andThen(queryTokens({ key: searchKey, query })),
    Effect.flatMap((tokens) =>
      searchMessages({ guildId, tokens, channelIds: [channelId], offset: 0, limit: SEARCH_LIMIT }),
    ),
    Effect.map(({ entries }) =>
      pipe(
        entries,
        Array.map(({ id }) => id),
      ),
    ),
  );

export const namedGuild = (guildId: string): Effect.Effect<void, never, Database> =>
  createGuildKey.pipe(
    Effect.flatMap((wrappedKey) =>
      atomic((db) => [
        db.insert(guild).values({
          id: guildId,
          name: `guild ${guildId}`,
          ownerId: OWNER,
          wrappedKey,
          joinedAt: DateTime.toDate(SEEDED),
        }),
      ]),
    ),
  );

export const consentedGuild = ({
  guildId,
  channelId,
}: GuildChannel): Effect.Effect<void, never, Database> =>
  createGuildKey.pipe(
    Effect.flatMap((wrappedKey) =>
      atomic((db) => [
        db.insert(guild).values({
          id: guildId,
          name: "guild",
          ownerId: OWNER,
          wrappedKey,
          joinedAt: DateTime.toDate(SEEDED),
        }),
        db.insert(ingestConsent).values({
          guildId,
          grantedBy: OWNER,
          grantedAt: DateTime.toDate(SEEDED),
          noticeChannelId: channelId,
        }),
      ]),
    ),
    Effect.asVoid,
  );

export const storedCount = (guildId: string): Effect.Effect<number> =>
  Effect.promise(() => guildStore(guildId).count());
