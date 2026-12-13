import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import {
  Array,
  DateTime,
  Effect,
  Option,
  pipe,
  Schema,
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

import { registerListMembers } from "./list-members.server.ts";

const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) => db.select({ id: guild.id, wrappedKey: guild.wrappedKey }).from(guild)).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.findFirst(rows, ({ id }) => id === guildId))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

/** @hime5 web.test.features.list-members.api.list-members-server.user */
const USER = "900";

/** @hime5 web.test.features.list-members.api.list-members-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.list-members.api.list-members-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.list-members.api.list-members-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.list-members.api.list-members-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.list-members.api.list-members-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.list-members.api.list-members-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.list-members.api.list-members-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.list-members.api.list-members-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.list-members.api.list-members-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.list-members.api.list-members-server.sse-data */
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

/** @hime5 web.test.features.list-members.api.list-members-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.list-members.api.list-members-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.list-members.api.list-members-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.list-members.api.list-members-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.list-members.api.list-members-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.list-members.api.list-members-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.list-members.api.list-members-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.list-members.api.list-members-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.list-members.api.list-members-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.list-members.api.list-members-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.list-members.api.list-members-server.staff-role */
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

/** @hime5 web.test.features.list-members.api.list-members-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.list-members.api.list-members-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.list-members.api.list-members-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.list-members.api.list-members-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.list-members.api.list-members-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.list-members.api.list-members-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.list-members.api.list-members-server.a-open-message */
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

/** @hime5 web.test.features.list-members.api.list-members-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.list-members.api.list-members-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.list-members.api.list-members-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.list-members.api.list-members-server.d-open */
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

/** @hime5 web.test.features.list-members.api.list-members-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.list-members.api.list-members-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.list-members.api.list-members-server.seeded-at */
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

/** @hime5 web.test.features.list-members.api.list-members-server.same-words */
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

/** @hime5 web.test.features.list-members.api.list-members-server.seed-member */
type SeedMember = Readonly<{
  userId: string;
  username: string;
  nick: string | null;
  roles: readonly string[];
  joinedAt: number | null;
  leftAt: number | null;
}>;

/** @hime5 web.test.features.list-members.api.list-members-server.sealed-member */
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

/** @hime5 web.test.features.list-members.api.list-members-server.member-seed */
type MemberSeed = Readonly<{
  guildId: string;
  members: readonly SeedMember[];
  roleNames: Readonly<Record<string, string>>;
  updatedAt: number;
}>;

/** @hime5 web.test.features.list-members.api.list-members-server.no-global-name */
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

/** @hime5 web.test.features.list-members.api.list-members-server.seed-link */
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

const callTool = userToolCaller([registerListMembers]);

/** @hime5 web.test.features.list-members.api.list-members-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-members.api.list-members-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-members.api.list-members-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.list-members.api.list-members-server.role-name */
const ROLE_NAME = "メンバー";
/** @hime5 web.test.features.list-members.api.list-members-server.joined */
const JOINED = DateTime.makeUnsafe("2026-09-01T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.later */
const LATER = DateTime.makeUnsafe("2026-09-10T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.left */
const LEFT = DateTime.makeUnsafe("2026-10-20T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.still-here */
const STILL_HERE = Option.getOrNull(Option.none<number>());
/** @hime5 web.test.features.list-members.api.list-members-server.no-nick */
const NO_NICK = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.list-members.api.list-members-server.member */
const Member = Schema.Struct({
  id: Schema.String,
  nick: Schema.NullOr(Schema.String),
  roles: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  leftAt: Schema.NullOr(Schema.String),
  linkedAccounts: Schema.Array(Schema.Struct({ type: Schema.String, name: Schema.String })),
});
/** @hime5 web.test.features.list-members.api.list-members-server.members */
const Members = Schema.Struct({
  ingest: Schema.String,
  total: Schema.Int,
  members: Schema.Array(Member),
});
const decodeMembers = Schema.decodeUnknownEffect(Members);

const listMembers = (args: Readonly<Record<string, unknown>>): Effect.Effect<typeof Members.Type> =>
  callTool({ name: "list_members", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
    Effect.flatMap(decodeMembers),
    Effect.orDie,
  );

/** @hime5 web.test.features.list-members.api.list-members-server.seeded-members */
const seeded = seedMembers({
  guildId: GUILD_A,
  members: [
    {
      userId: BOB,
      username: "bob",
      nick: NO_NICK,
      roles: [],
      joinedAt: DateTime.toEpochMillis(LATER),
      leftAt: STILL_HERE,
    },
    {
      userId: ALICE,
      username: "alice",
      nick: "ありす",
      roles: [MEMBER_ROLE],
      joinedAt: DateTime.toEpochMillis(JOINED),
      leftAt: STILL_HERE,
    },
    {
      userId: CAROL,
      username: "carol",
      nick: NO_NICK,
      roles: [],
      joinedAt: STILL_HERE,
      leftAt: DateTime.toEpochMillis(LEFT),
    },
  ],
  roleNames: { [MEMBER_ROLE]: ROLE_NAME },
  updatedAt: DateTime.toEpochMillis(LATER),
});

/** @hime5 web.test.features.list-members.api.list-members-server.linked */
const LINKED = [
  {
    discordUserId: ALICE,
    type: "github",
    name: "alice-dev",
    verified: true,
    publishedAt: 1,
  },
];

/** @hime5 web.test.features.list-members.api.list-members-server.seed-all */
const seedAll = seeded.pipe(Effect.andThen(seedLinkedAccounts(LINKED)));

beforeAll(() =>
  Effect.runPromise(Effect.promise(seedScenario).pipe(Effect.andThen(seedAll), withDatabase)),
);

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

const idsOf = (members: readonly Readonly<{ id: string }>[]): readonly string[] =>
  pipe(
    members,
    Array.map(({ id }) => id),
  );

it.effect("lists the members still in the server, earliest join first, with role names", () =>
  Effect.gen(function* directory() {
    const { total, members } = yield* listMembers({ serverId: GUILD_A });

    expect({ total, ids: idsOf(members) }).toStrictEqual({ total: 2, ids: [ALICE, BOB] });
    expect(
      Array.head(members).pipe(Option.map(({ nick, roles }) => ({ nick, roles }))),
    ).toStrictEqual(Option.some({ nick: "ありす", roles: [{ id: MEMBER_ROLE, name: ROLE_NAME }] }));
  }),
);

it.effect("finds members by any of their names", () =>
  Effect.gen(function* byName() {
    const { members: byUsername } = yield* listMembers({ serverId: GUILD_A, query: "BO" });
    const { members: byNick } = yield* listMembers({ serverId: GUILD_A, query: "ありす" });

    expect({ byUsername: idsOf(byUsername), byNick: idsOf(byNick) }).toStrictEqual({
      byUsername: [BOB],
      byNick: [ALICE],
    });
  }),
);

it.effect("looks up people by ID, including those who left", () =>
  Effect.gen(function* byId() {
    const { members } = yield* listMembers({ serverId: GUILD_A, userIds: [CAROL] });

    expect(
      pipe(
        members,
        Array.map(({ id, leftAt }) => ({ id, leftAt })),
      ),
    ).toStrictEqual([{ id: CAROL, leftAt: DateTime.formatIso(LEFT) }]);
  }),
);

it.effect("returns no members before the admin consents", () =>
  Effect.gen(function* notConsented() {
    const { ingest, members } = yield* listMembers({ serverId: GUILD_B });

    expect({ ingest, members }).toStrictEqual({ ingest: "notConsented", members: [] });
  }),
);

it.effect("carries the accounts each current member chose to show", () =>
  Effect.gen(function* linked() {
    const { members } = yield* listMembers({ serverId: GUILD_A });

    expect(
      pipe(
        members,
        Array.map(({ id, linkedAccounts }) => ({ id, linkedAccounts })),
      ),
    ).toStrictEqual([
      { id: ALICE, linkedAccounts: [{ type: "github", name: "alice-dev" }] },
      { id: BOB, linkedAccounts: [] },
    ]);
  }),
);
