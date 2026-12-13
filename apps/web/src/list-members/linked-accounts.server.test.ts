import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import {
  DateTime,
  Effect,
  Option,
  Schema,
  pipe,
  Array,
  Record,
  Layer,
  String as Str,
} from "effect";

import { createGuildKey, openGuildKeys, sealMessage, sealMember } from "#/crypto/index.server";
import type { Database } from "#/db/index.server";
import {
  query,
  linkedAccount,
  user,
  channel,
  guild,
  role,
  ingestConsent,
  databaseLayer,
} from "#/db/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { indexTokens, guildStore } from "#/guild-message/index.server";
import { answerMcp, serverWith } from "#/mcp/index";
import type { toolRegistration } from "#/mcp/index";

import { registerListLinkedAccounts } from "./linked-accounts.server.ts";

const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) => db.select({ id: guild.id, wrappedKey: guild.wrappedKey }).from(guild)).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.findFirst(rows, ({ id }) => id === guildId))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

/** @hime5 web.test.features.list-members.api.linked-accounts-server.user */
const USER = "900";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.list-members.api.linked-accounts-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.list-members.api.linked-accounts-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.sse-data */
const SSE_DATA = "data: ";

const sseData = (body: string): string =>
  pipe(
    body,
    Str.split("\n"),
    Array.filter((line) => pipe(line, Str.startsWith(SSE_DATA))),
    Array.map((line) => pipe(line, Str.slice(SSE_DATA.length))),
    Array.join(""),
  );

const toolCaller =
  (respond: (request: Request) => Promise<Response>): CallTool =>
  ({
    name,
    args,
  }: Readonly<{
    name: string;
    args: Readonly<Record<string, unknown>>;
  }>) =>
    Effect.gen(function* call() {
      const body = yield* encodeToolCall({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      });
      const response = yield* Effect.promise(() => respond(requestOf(body)));
      const text = yield* Effect.promise(() => response.text());
      const {
        result: {
          content: [{ text: answer }],
          structuredContent,
          isError,
        },
      } = yield* decodeToolResponse(sseData(text));
      return { text: answer, isError, structured: Option.fromUndefinedOr(structuredContent) };
    }).pipe(Effect.orDie);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.list-members.api.linked-accounts-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.staff-role */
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

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.a-open-message */
const A_OPEN_MESSAGE = "1100";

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

/** @hime5 web.test.features.list-members.api.linked-accounts-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.d-open */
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

/** @hime5 web.test.features.list-members.api.linked-accounts-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seeded-at */
const SCENARIO_SEEDED_AT = DateTime.toDate(SEEDED);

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
      grantedAt: SCENARIO_SEEDED_AT,
      noticeChannelId: Array.head(channels).pipe(
        Option.map((first) => first.id),
        Option.getOrElse(() => id),
      ),
    }),
  ).pipe(Effect.asVoid);
};

/** @hime5 web.test.features.list-members.api.linked-accounts-server.same-words */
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
        joinedAt: SCENARIO_SEEDED_AT,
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

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seed-member */
type SeedMember = Readonly<{
  userId: string;
  username: string;
  nick: string | null;
  roles: readonly string[];
  joinedAt: number | null;
  leftAt: number | null;
}>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.sealed-member */
type SealedMember = Readonly<{
  userId: string;
  sealed: string;
  roles: readonly string[];
  bot: boolean;
  joinedAt: number | null;
}>;

const departuresOf = (
  members: readonly SeedMember[],
): readonly Readonly<{ userId: string; at: number }>[] =>
  pipe(
    members,
    Array.flatMap(({ userId, leftAt }) =>
      pipe(
        Option.fromNullOr(leftAt),
        Option.map((at) => ({ userId, at })),
        Option.toArray,
      ),
    ),
  );

/** @hime5 web.test.features.list-members.api.linked-accounts-server.member-seed */
type MemberSeed = Readonly<{
  guildId: string;
  members: readonly SeedMember[];
  roleNames: Readonly<Record<string, string>>;
  updatedAt: number;
}>;

/** @hime5 web.test.features.list-members.api.linked-accounts-server.no-global-name */
const NO_GLOBAL_NAME = Option.getOrNull(Option.none<string>());

const seedMembers = ({
  guildId,
  members,
  roleNames,
  updatedAt,
}: MemberSeed): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seed() {
    const { key } = yield* guildKeys(guildId);
    const sealRow = ({ username, nick, ...member }: SeedMember): Effect.Effect<SealedMember> =>
      sealMember({ username, globalName: NO_GLOBAL_NAME, nick }, key, {
        guildId,
        userId: member.userId,
      }).pipe(
        Effect.map((sealed) => ({
          userId: member.userId,
          sealed,
          roles: member.roles,
          bot: false,
          joinedAt: member.joinedAt,
        })),
      );
    const rows = yield* Effect.forEach(members, sealRow, { concurrency: 1 });
    yield* Effect.promise(() =>
      guildStore(guildId).saveMembers({ members: rows, now: updatedAt, coverage: "partial" }),
    );
    yield* Effect.forEach(
      departuresOf(members),
      ({ userId, at }) => Effect.promise(() => guildStore(guildId).departMembers([userId], at)),
      { concurrency: 1, discard: true },
    );
    yield* Effect.forEach(
      Record.toEntries(roleNames),
      ([id, name]) =>
        query((db) =>
          db
            .insert(role)
            .values({ id, guildId, name, permissions: NOTHING })
            .onConflictDoUpdate({ target: role.id, set: { name } }),
        ),
      { concurrency: 1, discard: true },
    );
  });

const userToolCaller = (registrations: readonly ReturnType<typeof toolRegistration>[]): CallTool =>
  toolCaller((request) => answerMcp(serverWith(registrations))(USER, request));

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seed-link */
type SeedLink = Readonly<{
  discordUserId: string;
  type: string;
  name: string;
  verified: boolean;
  publishedAt: number;
}>;

const accountUserOf = (discordUserId: string): string => `user-${discordUserId}`;

const seedLinkedAccounts = (links: readonly SeedLink[]): Effect.Effect<void, never, Database> => {
  const owners = pipe(
    links,
    Array.map(({ discordUserId }) => accountUserOf(discordUserId)),
    Array.dedupe,
    Array.map((id) => ({ id, name: id, email: `${id}@users.discord.invalid` })),
  );
  const rows = pipe(
    links,
    Array.map(({ discordUserId, type, name, verified, publishedAt }) => ({
      userId: accountUserOf(discordUserId),
      discordUserId,
      type,
      name,
      verified,
      publishedAt,
    })),
  );
  return query((db) => db.insert(user).values(owners)).pipe(
    Effect.andThen(query((db) => db.insert(linkedAccount).values(rows))),
    Effect.asVoid,
  );
};

const callTool = userToolCaller([registerListLinkedAccounts]);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.joined */
const JOINED = DateTime.makeUnsafe("2026-09-01T00:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.left */
const LEFT = DateTime.makeUnsafe("2026-10-20T00:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.published */
const PUBLISHED = DateTime.makeUnsafe("2026-11-02T09:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.still-here */
const STILL_HERE = Option.getOrNull(Option.none<number>());
/** @hime5 web.test.features.list-members.api.linked-accounts-server.no-nick */
const NO_NICK = Option.getOrNull(Option.none<string>());

const memberOf = (userId: string, leftAt: number | null): SeedMember => ({
  userId,
  username: userId,
  nick: NO_NICK,
  roles: [],
  joinedAt: DateTime.toEpochMillis(JOINED),
  leftAt,
});

const linkOf = (discordUserId: string, type: string, name: string): SeedLink => ({
  discordUserId,
  type,
  name,
  verified: true,
  publishedAt: DateTime.toEpochMillis(PUBLISHED),
});

const linkView = (
  type: string,
  name: string,
): Readonly<{ type: string; name: string; verified: boolean; publishedAt: string }> => ({
  type,
  name,
  verified: true,
  publishedAt: DateTime.formatIso(PUBLISHED),
});

const listLinkedAccounts = (args: Readonly<Record<string, unknown>>): Effect.Effect<unknown> =>
  callTool({ name: "list_linked_accounts", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
  );

/** @hime5 web.test.features.list-members.api.linked-accounts-server.members */
const MEMBERS = [
  memberOf(ALICE, STILL_HERE),
  memberOf(BOB, DateTime.toEpochMillis(LEFT)),
  memberOf(CAROL, STILL_HERE),
];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.links */
const LINKS = [
  linkOf(ALICE, "steam", "alice_s"),
  linkOf(ALICE, "github", "alice"),
  linkOf(BOB, "github", "bob"),
];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toEpochMillis(PUBLISHED);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seeded-scenario */
const seeded = Effect.promise(seedScenario).pipe(
  Effect.andThen(
    seedMembers({
      guildId: GUILD_A,
      members: MEMBERS,
      roleNames: {},
      updatedAt: SEEDED_AT,
    }),
  ),
  Effect.andThen(seedLinkedAccounts(LINKS)),
);

beforeAll(() => Effect.runPromise(seeded.pipe(withDatabase)));

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

it.effect("answers only current members who published accounts", () =>
  Effect.gen(function* published() {
    const page = yield* listLinkedAccounts({ serverId: GUILD_A, userIds: [ALICE, BOB, CAROL] });

    expect(page).toStrictEqual({
      ingest: "consented",
      people: [
        { userId: ALICE, accounts: [linkView("github", "alice"), linkView("steam", "alice_s")] },
      ],
    });
  }),
);
