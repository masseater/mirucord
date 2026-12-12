import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import {
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  RouteBases,
  Routes,
} from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe, Record } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server";
import { channel, query, guild, ingestConsent, role, withDatabase } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { indexTokens } from "./search-tokens.server.ts";
import { guildStore } from "./store-stub.server.ts";
import type { IndexedMessage } from "./store-types.ts";

/** @hime5 web.test.shared.guild-message.api.scenario-support.user */
export const USER = "900";
/** @hime5 web.test.shared.guild-message.api.scenario-support.owner */
export const OWNER = "901";
/** @hime5 web.test.shared.guild-message.api.scenario-support.guild-a */
export const GUILD_A = "100";
/** @hime5 web.test.shared.guild-message.api.scenario-support.guild-b */
export const GUILD_B = "200";
/** @hime5 web.test.shared.guild-message.api.scenario-support.guild-c */
export const GUILD_C = "300";
/** @hime5 web.test.shared.guild-message.api.scenario-support.guild-d */
export const GUILD_D = "400";
/** @hime5 web.test.shared.guild-message.api.scenario-support.member-role */
export const MEMBER_ROLE = "150";
/** @hime5 web.test.shared.guild-message.api.scenario-support.staff-role */
const STAFF_ROLE = "160";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-open */
export const A_OPEN = "110";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-staff */
export const A_STAFF = "120";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-category */
const A_CATEGORY = "130";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-staff-thread */
export const A_STAFF_THREAD = "121";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-private-thread */
export const A_PRIVATE_THREAD = "111";
/** @hime5 web.test.shared.guild-message.api.scenario-support.b-open */
export const B_OPEN = "210";
/** @hime5 web.test.shared.guild-message.api.scenario-support.c-open */
const C_OPEN = "310";
/** @hime5 web.test.shared.guild-message.api.scenario-support.d-open */
export const D_OPEN = "410";
/** @hime5 web.test.shared.guild-message.api.scenario-support.a-open-message */
export const A_OPEN_MESSAGE = "1100";
/** @hime5 web.test.shared.guild-message.api.scenario-support.same-words */
export const SAME_WORDS = "来週のオフ会の集合場所";
/** @hime5 web.test.shared.guild-message.api.scenario-support.nothing */
const NOTHING = "0";
/** @hime5 web.test.shared.guild-message.api.scenario-support.not-found */
const NOT_FOUND = 404;
/** @hime5 web.test.shared.guild-message.api.scenario-support.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();
/** @hime5 web.test.shared.guild-message.api.scenario-support.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();
/** @hime5 web.test.shared.guild-message.api.scenario-support.seeded */
export const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");
/** @hime5 web.test.shared.guild-message.api.scenario-support.seeded-at */
const SEEDED_AT = DateTime.toDate(SEEDED);

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];
/** @hime5 web.test.shared.guild-message.api.scenario-support.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;
/** @hime5 web.test.shared.guild-message.api.scenario-support.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;
/** @hime5 web.test.shared.guild-message.api.scenario-support.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: "granted" | "withdrawing" | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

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

/** @hime5 web.test.shared.guild-message.api.scenario-support.roles-by-membership */
const ROLES_BY_MEMBERSHIP: Readonly<Record<string, readonly string[]>> = {
  [`${GUILD_A}/${USER}`]: [MEMBER_ROLE],
  [`${GUILD_B}/${USER}`]: [],
  [`${GUILD_D}/${USER}`]: [],
};

/** @hime5 web.test.shared.guild-message.api.scenario-support.discord-members */
export const discordMembers = http.get<Readonly<{ guildId: string; userId: string }>>(
  `${RouteBases.api}${decodeURIComponent(Routes.guildMember(":guildId", ":userId"))}`,
  ({ params: { guildId, userId } }) =>
    Option.match(Record.get(ROLES_BY_MEMBERSHIP, `${guildId}/${userId}`), {
      onNone: () => HttpResponse.json({ message: "Unknown Member" }, { status: NOT_FOUND }),
      onSome: (roles) => HttpResponse.json({ roles }),
    }),
);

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

export const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) =>
    db.select({ wrappedKey: guild.wrappedKey }).from(guild).where(eq(guild.id, guildId)),
  ).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.head(rows))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

export const seedScenario = (): Promise<void> =>
  run(Effect.forEach(GUILDS, seedGuild, { concurrency: 1, discard: true }).pipe(withDatabase));
