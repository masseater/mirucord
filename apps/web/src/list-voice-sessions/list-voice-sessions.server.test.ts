import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe, Schema, Record, String as Str } from "effect";

import { createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore, indexTokens } from "#/guild-message/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { answerMcp, serverWith } from "#/mcp/index";
import type { toolRegistration } from "#/mcp/index";

import { registerListVoiceSessions } from "./list-voice-sessions.server.ts";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.sse-data */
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

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.user */
const USER = "900";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.staff-role */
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

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.a-open-message */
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

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.d-open */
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

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.seeded-at */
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

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.same-words */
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

const userToolCaller = (registrations: readonly ReturnType<typeof toolRegistration>[]): CallTool =>
  toolCaller((request) => answerMcp(serverWith(registrations))(USER, request));

const callTool = userToolCaller([registerListVoiceSessions]);

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.morning */
const MORNING = DateTime.makeUnsafe("2026-11-01T09:00:00Z");
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.noon */
const NOON = DateTime.makeUnsafe("2026-11-01T12:00:00Z");
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.evening */
const EVENING = DateTime.makeUnsafe("2026-11-01T18:00:00Z");
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.still-there */
const STILL_THERE = Option.getOrNull(Option.none<number>());

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.moment */
const Moment = Schema.Struct({ at: Schema.String, precision: Schema.String });
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.session */
const Session = Schema.Struct({
  userId: Schema.String,
  channelId: Schema.String,
  joined: Moment,
  left: Schema.NullOr(Moment),
});
/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.sessions */
const Sessions = Schema.Struct({
  ingest: Schema.String,
  total: Schema.Int,
  nextCursor: Schema.optionalKey(Schema.String),
  sessions: Schema.Array(Session),
});
const decodeSessions = Schema.decodeUnknownEffect(Sessions);

const listVoice = (args: Readonly<Record<string, unknown>>): Effect.Effect<typeof Sessions.Type> =>
  callTool({ name: "list_voice_sessions", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
    Effect.flatMap(decodeSessions),
    Effect.orDie,
  );

/** @hime5 web.test.features.list-voice-sessions.api.list-voice-sessions-server.seed-sessions */
const seedSessions = Effect.gen(function* seedSessions() {
  const store = guildStore(GUILD_A);
  yield* Effect.promise(() =>
    store.saveVoiceChanges([
      { userId: ALICE, channelId: A_OPEN, at: DateTime.toEpochMillis(MORNING) },
      {
        userId: ALICE,
        channelId: Option.getOrNull(Option.none()),
        at: DateTime.toEpochMillis(NOON),
      },
    ]),
  );
  yield* Effect.promise(() =>
    store.saveVoiceSnapshot({
      at: DateTime.toEpochMillis(NOON),
      present: [{ userId: BOB, channelId: A_OPEN }],
    }),
  );
  yield* Effect.promise(() =>
    store.saveVoiceChanges([
      { userId: ALICE, channelId: A_STAFF, at: DateTime.toEpochMillis(EVENING) },
    ]),
  );
});

beforeAll(() => Effect.runPromise(Effect.promise(seedScenario).pipe(Effect.andThen(seedSessions))));

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

const usersOf = (sessions: (typeof Sessions.Type)["sessions"]): readonly string[] =>
  pipe(
    sessions,
    Array.map(({ userId }) => userId),
  );

it.effect("lists voice sessions in the channels you can see, newest join first", () =>
  Effect.gen(function* visible() {
    const { total, sessions } = yield* listVoice({ serverId: GUILD_A });

    expect({ total, sessions }).toStrictEqual({
      total: 2,
      sessions: [
        {
          userId: BOB,
          channelId: A_OPEN,
          joined: { at: DateTime.formatIso(NOON), precision: "noLaterThan" },
          left: STILL_THERE,
        },
        {
          userId: ALICE,
          channelId: A_OPEN,
          joined: { at: DateTime.formatIso(MORNING), precision: "exact" },
          left: { at: DateTime.formatIso(NOON), precision: "exact" },
        },
      ],
    });
  }),
);

it.effect("keeps the sessions of the given people that overlap a span", () =>
  Effect.gen(function* narrowed() {
    const { sessions: afterNoon } = yield* listVoice({
      serverId: GUILD_A,
      since: DateTime.formatIso(EVENING),
    });
    const { sessions: alice } = yield* listVoice({ serverId: GUILD_A, userIds: [ALICE] });

    expect({ afterNoon: usersOf(afterNoon), alice: usersOf(alice) }).toStrictEqual({
      afterNoon: [BOB],
      alice: [ALICE],
    });
  }),
);

it.effect("returns no sessions before the admin consents", () =>
  Effect.gen(function* notConsented() {
    const { ingest, sessions } = yield* listVoice({ serverId: GUILD_B });

    expect({ ingest, sessions }).toStrictEqual({ ingest: "notConsented", sessions: [] });
  }),
);

it.effect("pages with the nextCursor until the last page has none", () =>
  Effect.gen(function* paged() {
    const first = yield* listVoice({ serverId: GUILD_A, limit: 1 });
    const second = yield* listVoice({ serverId: GUILD_A, limit: 1, cursor: first.nextCursor });

    expect({
      first: usersOf(first.sessions),
      second: usersOf(second.sessions),
      hasMore: [
        Option.isSome(Option.fromUndefinedOr(first.nextCursor)),
        Option.isSome(Option.fromUndefinedOr(second.nextCursor)),
      ],
    }).toStrictEqual({ first: [BOB], second: [ALICE], hasMore: [true, false] });
  }),
);

it.effect("refuses a cursor that was not made by this tool", () =>
  Effect.gen(function* forged() {
    const { isError } = yield* callTool({
      name: "list_voice_sessions",
      args: { serverId: GUILD_A, cursor: "not-a-cursor" },
    });

    expect(isError).toBe(true);
  }),
);
