import { it, beforeAll, expect, beforeEach } from "@effect/vitest";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe, Schema, Record, String as Str } from "effect";

import { createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { indexTokens, guildStore } from "#/guild-message/index.server";
import { answerMcp, serverWith } from "#/mcp/index";
import type { toolRegistration } from "#/mcp/index";

import { registerGetServer, registerListChannels } from "./index.server.ts";

/** @hime5 web.test.features.get-server.api.get-server-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.get-server.api.get-server-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.get-server.api.get-server-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.get-server.api.get-server-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.get-server.api.get-server-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.get-server.api.get-server-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.get-server.api.get-server-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.get-server.api.get-server-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.get-server.api.get-server-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.get-server.api.get-server-server.sse-data */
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

/** @hime5 web.test.features.get-server.api.get-server-server.user */
const USER = "900";

/** @hime5 web.test.features.get-server.api.get-server-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.get-server.api.get-server-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.get-server.api.get-server-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.get-server.api.get-server-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.get-server.api.get-server-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.get-server.api.get-server-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.get-server.api.get-server-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.get-server.api.get-server-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.get-server.api.get-server-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.get-server.api.get-server-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.get-server.api.get-server-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.get-server.api.get-server-server.staff-role */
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

/** @hime5 web.test.features.get-server.api.get-server-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.get-server.api.get-server-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.get-server.api.get-server-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.get-server.api.get-server-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.get-server.api.get-server-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.get-server.api.get-server-server.a-open-message */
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

/** @hime5 web.test.features.get-server.api.get-server-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.get-server.api.get-server-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.get-server.api.get-server-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.get-server.api.get-server-server.d-open */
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

/** @hime5 web.test.features.get-server.api.get-server-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.get-server.api.get-server-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.get-server.api.get-server-server.seeded-at */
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

/** @hime5 web.test.features.get-server.api.get-server-server.same-words */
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

const callTool = userToolCaller([registerGetServer]);

/** @hime5 web.test.features.get-server.api.get-server-server.stored-at */
const StoredAt = Schema.NullOr(Schema.String);
/** @hime5 web.test.features.get-server.api.get-server-server.oldest-channel */
const OldestChannel = Schema.Struct({ id: Schema.String, oldestStoredAt: StoredAt });
/** @hime5 web.test.features.get-server.api.get-server-server.oldest */
const Oldest = Schema.Struct({ channels: Schema.Array(OldestChannel) });
const decodeOldest = Schema.decodeUnknownEffect(Oldest);

beforeAll(() => seedScenario());

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

it.effect("tells when the oldest stored message of each channel was posted", () =>
  Effect.gen(function* oldest() {
    const { channels } = yield* callTool({
      name: "get_server",
      args: { serverId: GUILD_A },
    }).pipe(
      Effect.map(({ structured }) => Option.getOrUndefined(structured)),
      Effect.flatMap(decodeOldest),
      Effect.orDie,
    );

    expect(
      pipe(
        channels,
        Array.filter(({ id }) => id === A_OPEN),
      ),
    ).toStrictEqual([{ id: A_OPEN, oldestStoredAt: DateTime.formatIso(SEEDED) }]);
  }),
);

it.effect("keeps the deprecated list_channels answering with the same channels", () =>
  Effect.gen(function* deprecated() {
    const { channels } = yield* userToolCaller([registerListChannels])({
      name: "list_channels",
      args: { serverId: GUILD_A },
    }).pipe(
      Effect.map(({ structured }) => Option.getOrUndefined(structured)),
      Effect.flatMap(decodeOldest),
      Effect.orDie,
    );

    expect(
      pipe(
        channels,
        Array.map(({ id }) => id),
      ),
    ).toContain(A_OPEN);
  }),
);
