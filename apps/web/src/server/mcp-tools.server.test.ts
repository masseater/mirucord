import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import { Array, Effect, Option, pipe, Schema, String as Str, Record, DateTime } from "effect";

import { createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { indexTokens, guildStore } from "#/guild-message/index.server";
import { answerMcp } from "#/mcp/index";

import { buildServer } from "./mcp-tools.server.ts";

/** @hime5 web.test.app.server.mcp-tools-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.app.server.mcp-tools-server.a-open-message */
const A_OPEN_MESSAGE = "1100";

/** @hime5 web.test.app.server.mcp-tools-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.app.server.mcp-tools-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.app.server.mcp-tools-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.app.server.mcp-tools-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.app.server.mcp-tools-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.app.server.mcp-tools-server.user */
const USER = "900";

/** @hime5 web.test.app.server.mcp-tools-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.app.server.mcp-tools-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.app.server.mcp-tools-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.app.server.mcp-tools-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

/** @hime5 web.test.app.server.mcp-tools-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.app.server.mcp-tools-server.d-open */
const D_OPEN = "410";

/** @hime5 web.test.app.server.mcp-tools-server.same-words */
const SAME_WORDS = "来週のオフ会の集合場所";

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.app.server.mcp-tools-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.app.server.mcp-tools-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.app.server.mcp-tools-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.app.server.mcp-tools-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.app.server.mcp-tools-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.app.server.mcp-tools-server.staff-role */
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

/** @hime5 web.test.app.server.mcp-tools-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.app.server.mcp-tools-server.a-category */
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

/** @hime5 web.test.app.server.mcp-tools-server.c-open */
const C_OPEN = "310";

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

/** @hime5 web.test.app.server.mcp-tools-server.owner */
const OWNER = "901";

/** @hime5 web.test.app.server.mcp-tools-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.app.server.mcp-tools-server.seeded-at */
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

/** @hime5 web.test.app.server.mcp-tools-server.ids */
const Ids = Schema.Array(Schema.Struct({ id: Schema.String }));

/** @hime5 web.test.app.server.mcp-tools-server.listing */
const Listing = Schema.Struct({
  servers: Schema.optionalKey(Ids),
  channels: Schema.optionalKey(Ids),
  messages: Schema.optionalKey(Ids),
});

type ListingKey = keyof typeof Listing.Type;

/** @hime5 web.test.app.server.mcp-tools-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

const decodeListing = Schema.decodeUnknownEffect(Listing);

const idsOf =
  (key: ListingKey) =>
  (outcome: Effect.Effect<ToolOutcome>): Effect.Effect<readonly string[]> =>
    outcome.pipe(
      Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodeListing)),
      Effect.map((listing) => Option.getOrElse(Option.fromUndefinedOr(listing[key]), () => [])),
      Effect.map((items) =>
        pipe(
          items,
          Array.map(({ id }) => id),
        ),
      ),
      Effect.orDie,
    );

/** @hime5 web.test.app.server.mcp-tools-server.read-ingest */
const ReadIngest = Schema.Struct({ ingest: Schema.String });

const decodeReadIngest = Schema.decodeUnknownEffect(ReadIngest);

const readIngestOf = (outcome: Effect.Effect<ToolOutcome>): Effect.Effect<string> =>
  outcome.pipe(
    Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodeReadIngest)),
    Effect.map(({ ingest }) => ingest),
    Effect.orDie,
  );

/** @hime5 web.test.app.server.mcp-tools-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.app.server.mcp-tools-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.app.server.mcp-tools-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.app.server.mcp-tools-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.app.server.mcp-tools-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.app.server.mcp-tools-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.app.server.mcp-tools-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.app.server.mcp-tools-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.app.server.mcp-tools-server.sse-data */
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

const callTool = toolCaller((request) => answerMcp(buildServer)(USER, request));

/** @hime5 web.test.app.server.mcp-tools-server.refused */
const REFUSED = { text: "Channel not found", isError: true, structured: Option.none() };

/** @hime5 web.test.app.server.mcp-tools-server.pending-channel */
const PendingChannel = Schema.Struct({ channelId: Schema.String });
/** @hime5 web.test.app.server.mcp-tools-server.search-ingest */
const SearchIngest = Schema.Struct({ notFullyIngested: Schema.Array(PendingChannel) });
const decodeSearchIngest = Schema.decodeUnknownEffect(SearchIngest);
const decodeJsonText = Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown));

const notFullyIngestedOf = (
  outcome: Effect.Effect<ToolOutcome>,
): Effect.Effect<readonly string[]> =>
  outcome.pipe(
    Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodeSearchIngest)),
    Effect.map(({ notFullyIngested }) =>
      pipe(
        notFullyIngested,
        Array.map(({ channelId }) => channelId),
      ),
    ),
    Effect.orDie,
  );

/** @hime5 web.test.app.server.mcp-tools-server.found-ids */
const FoundIds = Schema.Array(Schema.Struct({ id: Schema.String }));
/** @hime5 web.test.app.server.mcp-tools-server.found */
const Found = Schema.Struct({ total: Schema.Finite, messages: FoundIds });
const decodeFound = Schema.decodeUnknownEffect(Found);

const foundOf = (
  outcome: Effect.Effect<ToolOutcome>,
): Effect.Effect<Readonly<{ total: number; ids: readonly string[] }>> =>
  outcome.pipe(
    Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodeFound)),
    Effect.map(({ total, messages }) => ({
      total,
      ids: pipe(
        messages,
        Array.map(({ id }) => id),
      ),
    })),
    Effect.orDie,
  );

beforeAll(() => seedScenario());

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

it.effect("lists only the servers the user belongs to", () =>
  Effect.gen(function* listServers() {
    const ids = yield* idsOf("servers")(callTool({ name: "list_servers", args: {} }));

    expect(ids).toStrictEqual([GUILD_A, GUILD_B, GUILD_D]);
  }),
);

it.effect("lists only the channels the user can read", () =>
  Effect.gen(function* listChannels() {
    const ids = yield* idsOf("channels")(
      callTool({ name: "list_channels", args: { serverId: GUILD_A } }),
    );

    expect(ids).toStrictEqual([A_OPEN]);
  }),
);

it.effect("does not report a category as a channel still being stored", () =>
  Effect.gen(function* searchIngest() {
    const pending = yield* notFullyIngestedOf(
      callTool({ name: "find_messages", args: { serverId: GUILD_A, query: SAME_WORDS } }),
    );

    expect(pending).toStrictEqual([]);
  }),
);

it.effect("refuses to search an unreadable channel, its threads or one from another server", () =>
  Effect.gen(function* searchRefused() {
    const outcomes = yield* Effect.forEach(
      pipe(
        [A_STAFF, A_STAFF_THREAD, A_PRIVATE_THREAD, B_OPEN],
        Array.map((channelId) => ({
          name: "find_messages",
          args: { serverId: GUILD_A, query: SAME_WORDS, channelId },
        })),
      ),
      callTool,
      { concurrency: 1 },
    );

    expect(outcomes).toStrictEqual(Array.replicate(REFUSED, outcomes.length));
  }),
);

it.effect("searches a readable channel without its private threads", () =>
  Effect.gen(function* searchChannelFilter() {
    const found = yield* foundOf(
      callTool({
        name: "find_messages",
        args: { serverId: GUILD_A, query: SAME_WORDS, channelId: A_OPEN },
      }),
    );

    expect(found).toStrictEqual({ total: 1, ids: [A_OPEN_MESSAGE] });
  }),
);

it.effect("counts keyword matches only in the channels the user can read", () =>
  Effect.gen(function* find() {
    const found = yield* Effect.all(
      [
        foundOf(callTool({ name: "find_messages", args: { serverId: GUILD_A, query: "オフ会" } })),
        foundOf(callTool({ name: "find_messages", args: { serverId: GUILD_A, query: "飲み会" } })),
        foundOf(callTool({ name: "find_messages", args: { serverId: GUILD_A, query: "週" } })),
        foundOf(callTool({ name: "find_messages", args: { serverId: GUILD_A, query: "所の" } })),
      ],
      { concurrency: 1 },
    );

    expect(found).toStrictEqual([
      { total: 1, ids: [A_OPEN_MESSAGE] },
      { total: 0, ids: [] },
      { total: 1, ids: [A_OPEN_MESSAGE] },
      { total: 0, ids: [] },
    ]);
  }),
);

it.effect("refuses to read an unreadable channel, its threads or one from another server", () =>
  Effect.gen(function* readRefused() {
    const outcomes = yield* Effect.forEach(
      [A_STAFF, A_STAFF_THREAD, A_PRIVATE_THREAD, B_OPEN],
      (channelId) => callTool({ name: "read_messages", args: { serverId: GUILD_A, channelId } }),
      { concurrency: 1 },
    );

    expect(outcomes).toStrictEqual([REFUSED, REFUSED, REFUSED, REFUSED]);
  }),
);

it.effect("returns no messages from a server whose admin has not consented or withdrew", () =>
  Effect.gen(function* withoutConsent() {
    const read = yield* Effect.forEach(
      [
        { serverId: GUILD_B, channelId: B_OPEN },
        { serverId: GUILD_D, channelId: D_OPEN },
      ],
      (args) => idsOf("messages")(callTool({ name: "read_messages", args })),
      { concurrency: 1 },
    );
    const counted = yield* Effect.forEach(
      [GUILD_B, GUILD_D],
      (serverId) =>
        foundOf(callTool({ name: "find_messages", args: { serverId, query: "オフ会" } })),
      { concurrency: 1 },
    );

    expect(read).toStrictEqual([[], []]);
    expect(counted).toStrictEqual([
      { total: 0, ids: [] },
      { total: 0, ids: [] },
    ]);
  }),
);

it.effect("reads a readable channel of the requested server", () =>
  Effect.gen(function* read() {
    const ids = yield* idsOf("messages")(
      callTool({ name: "read_messages", args: { serverId: GUILD_A, channelId: A_OPEN } }),
    );

    expect(ids).toStrictEqual([A_OPEN_MESSAGE]);
  }),
);

it.effect("tells a channel without consent apart from one that has no messages", () =>
  Effect.gen(function* readIngest() {
    const ingests = yield* Effect.all(
      [
        readIngestOf(
          callTool({ name: "read_messages", args: { serverId: GUILD_A, channelId: A_OPEN } }),
        ),
        readIngestOf(
          callTool({ name: "read_messages", args: { serverId: GUILD_B, channelId: B_OPEN } }),
        ),
        readIngestOf(
          callTool({ name: "read_messages", args: { serverId: GUILD_D, channelId: D_OPEN } }),
        ),
      ],
      { concurrency: 1 },
    );

    expect(ingests).toStrictEqual(["done", "notConsented", "notConsented"]);
  }),
);

it.effect("treats a server the user does not belong to as missing", () =>
  Effect.gen(function* foreignServer() {
    const outcome = yield* callTool({
      name: "find_messages",
      args: { serverId: GUILD_C, query: SAME_WORDS },
    });

    expect(outcome).toStrictEqual({
      text: "Server not found",
      isError: true,
      structured: Option.none(),
    });
  }),
);

it.effect("mirrors the structured result as JSON text for clients that read only text", () =>
  Effect.gen(function* textFallback() {
    const { text, structured } = yield* callTool({
      name: "read_messages",
      args: { serverId: GUILD_A, channelId: A_OPEN },
    });
    const parsed = yield* decodeJsonText(text);

    expect(Option.some(parsed)).toStrictEqual(structured);
  }),
);
