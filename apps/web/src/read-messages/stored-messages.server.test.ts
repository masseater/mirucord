import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import { Array, Effect, Option, pipe, Record, DateTime, Layer } from "effect";

import { createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { indexTokens, guildStore } from "#/guild-message/index.server";
import { resolveScope } from "#/scope/scope.server";

import { readMessages } from "./stored-messages.server.ts";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.user */
const USER = "900";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-open-message */
const A_OPEN_MESSAGE = "1100";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

/** @hime5 web.test.features.read-messages.api.stored-messages-server.owner */
const OWNER = "901";

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.read-messages.api.stored-messages-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.read-messages.api.stored-messages-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.read-messages.api.stored-messages-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: "granted" | "withdrawing" | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.read-messages.api.stored-messages-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.read-messages.api.stored-messages-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.staff-role */
const STAFF_ROLE = "160";

const topLevel = (
  id: string,
  type: ChannelType,
  overwrites: readonly Overwrite[],
): ScenarioChannel => ({
  id,
  type,
  parentId: Option.none<string>(),
  overwrites,
});

/** @hime5 web.test.features.read-messages.api.stored-messages-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.read-messages.api.stored-messages-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

const openGuild = ({
  id,
  consent,
  channelId,
  messageId,
}: Readonly<{
  id: string;
  consent: ScenarioGuild["consent"];
  channelId: string;
  messageId: string;
}>): ScenarioGuild => ({
  id,
  consent,
  roles: { [id]: READ },
  channels: [topLevel(channelId, ChannelType.GuildText, [])],
  messages: [{ id: messageId, channelId }],
});

/** @hime5 web.test.features.read-messages.api.stored-messages-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.read-messages.api.stored-messages-server.d-open */
const D_OPEN = "410";

const GUILDS: readonly ScenarioGuild[] = [
  {
    id: GUILD_A,
    consent: "granted",
    roles: { [GUILD_A]: READ, [MEMBER_ROLE]: NOTHING, [STAFF_ROLE]: NOTHING },
    channels: [
      topLevel(A_OPEN, ChannelType.GuildText, []),
      topLevel(A_STAFF, ChannelType.GuildText, STAFF_ONLY),
      topLevel(A_CATEGORY, ChannelType.GuildCategory, []),
      thread(A_STAFF_THREAD, ChannelType.PublicThread, A_STAFF),
      thread(A_PRIVATE_THREAD, ChannelType.PrivateThread, A_OPEN),
    ],
    messages: [
      { id: A_OPEN_MESSAGE, channelId: A_OPEN },
      { id: "1200", channelId: A_STAFF },
      { id: "1210", channelId: A_STAFF_THREAD },
      { id: "1110", channelId: A_PRIVATE_THREAD },
    ],
  },
  openGuild({ id: GUILD_B, consent: "notConsented", channelId: B_OPEN, messageId: "2100" }),
  openGuild({ id: GUILD_C, consent: "granted", channelId: C_OPEN, messageId: "3100" }),
  openGuild({ id: GUILD_D, consent: "withdrawing", channelId: D_OPEN, messageId: "4100" }),
];

/** @hime5 web.test.features.read-messages.api.stored-messages-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.read-messages.api.stored-messages-server.seeded-at */
const SEEDED_AT = DateTime.toDate(SEEDED);

const ingestedProgress = (
  seed: ScenarioGuild,
  { id: channelId, type }: ScenarioChannel,
): Partial<typeof channel.$inferInsert> => {
  if (seed.consent === "notConsented" || type === ChannelType.GuildCategory) {
    return {};
  }
  const newest = Array.findFirst(seed.messages, (stored) => stored.channelId === channelId);
  return {
    newestMessageId: newest.pipe(
      Option.map(({ id }) => id),
      Option.getOrNull,
    ),
    backfill: "done",
  };
};

const seedConsent = ({
  id,
  consent,
  channels,
}: ScenarioGuild): Effect.Effect<void, never, Database> => {
  if (consent === "notConsented") {
    return Effect.void;
  }
  return query((db) =>
    db.insert(ingestConsent).values({
      guildId: id,
      state: consent,
      grantedBy: OWNER,
      grantedAt: SEEDED_AT,
      noticeChannelId: Array.head(channels).pipe(
        Option.map((first) => first.id),
        Option.getOrElse(() => id),
      ),
    }),
  ).pipe(Effect.asVoid);
};

/** @hime5 web.test.features.read-messages.api.stored-messages-server.same-words */
const SAME_WORDS = "来週のオフ会の集合場所";

const sealedRows = (
  seed: ScenarioGuild,
  { key, searchKey }: Readonly<{ key: CryptoKey; searchKey: CryptoKey }>,
): Effect.Effect<readonly IndexedMessage[]> =>
  Effect.forEach(
    seed.messages,
    ({ id, channelId }) =>
      Effect.all(
        {
          sealed: sealMessage(
            {
              authorName: "someone",
              mentions: [],
              content: SAME_WORDS,
              attachments: [],
              embeds: [],
              stickers: [],
            },
            key,
            {
              guildId: seed.id,
              channelId,
              messageId: id,
            },
          ),
          tokens: indexTokens({ key: searchKey, texts: [SAME_WORDS] }),
        },
        { concurrency: 1 },
      ).pipe(
        Effect.map(({ sealed, tokens }) => ({
          row: {
            id,
            channelId,
            authorId: OWNER,
            sealed,
            createdAt: DateTime.toEpochMillis(SEEDED),
            editedAt: Option.getOrNull(Option.none<number>()),
            describedWith: Option.getOrNull(Option.none<string>()),
          },
          tokens,
          phrases: { status: "pending" },
        })),
      ),
    { concurrency: 1 },
  );

const seedGuild = (seed: ScenarioGuild): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seedRows() {
    const wrappedKey = yield* createGuildKey;
    yield* query((db) =>
      db.insert(guild).values({
        id: seed.id,
        name: `guild ${seed.id}`,
        ownerId: OWNER,
        wrappedKey,
        joinedAt: SEEDED_AT,
      }),
    );
    yield* query((db) =>
      db.insert(role).values(
        pipe(
          Record.toEntries(seed.roles),
          Array.map(([id, permissions]) => ({
            id,
            guildId: seed.id,
            permissions,
          })),
        ),
      ),
    );
    yield* query((db) =>
      db.insert(channel).values(
        pipe(
          seed.channels,
          Array.map((seedChannel) => ({
            id: seedChannel.id,
            guildId: seed.id,
            name: `channel ${seedChannel.id}`,
            type: seedChannel.type,
            parentId: Option.getOrNull(seedChannel.parentId),
            permissionOverwrites: seedChannel.overwrites,
            ...ingestedProgress(seed, seedChannel),
          })),
        ),
      ),
    );
    yield* seedConsent(seed);
    const keys = yield* openGuildKeys(wrappedKey);
    const rows = yield* sealedRows(seed, keys);
    yield* Effect.promise(() => guildStore(seed.id).write(rows, "overwrite"));
    yield* Effect.promise(() => guildStore(seed.id).publish());
  });

const seedScenario = (): Promise<void> =>
  Effect.runPromise(
    Effect.forEach(GUILDS, seedGuild, { concurrency: 1, discard: true }).pipe(
      Effect.provide(databaseLayer),
    ),
  );

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.read-messages.api.stored-messages-server.read-limit */
const READ_LIMIT = 50;

beforeAll(() => seedScenario());

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

const readPastChannelCheck = (
  channelId: string,
  guildId = GUILD_A,
): Effect.Effect<readonly string[]> =>
  resolveScope({ guildId, discordUserId: USER }).pipe(
    Effect.map(Option.getOrThrow),
    Effect.flatMap((scope) =>
      readMessages({ scope, channelId, before: Option.none(), limit: READ_LIMIT }),
    ),
    Effect.map((views) =>
      pipe(
        views,
        Array.map(({ id }) => id),
      ),
    ),
    Effect.orDie,
    withDatabase,
  );

it.effect("keeps unreadable and foreign messages out of a read past the channel check", () =>
  Effect.gen(function* readPastCheck() {
    const reads = yield* Effect.all(
      [
        readPastChannelCheck(A_OPEN),
        readPastChannelCheck(A_STAFF),
        readPastChannelCheck(A_STAFF_THREAD),
        readPastChannelCheck(A_PRIVATE_THREAD),
        readPastChannelCheck(B_OPEN),
        readPastChannelCheck(B_OPEN, GUILD_B),
      ],
      { concurrency: 1 },
    );

    expect(reads).toStrictEqual([[A_OPEN_MESSAGE], [], [], [], [], []]);
  }),
);
