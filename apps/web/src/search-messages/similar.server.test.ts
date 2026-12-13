import { it, beforeAll, beforeEach, expect } from "@effect/vitest";
import { runDurableObjectAlarm } from "cloudflare:test";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import {
  Array,
  Effect,
  Option,
  pipe,
  Schema,
  String as Str,
  DateTime,
  Record,
  Layer,
} from "effect";

import { DIMENSIONS } from "#/ai/index";
import { sealMessage, createGuildKey, openGuildKeys } from "#/crypto/index.server";
import type { Database } from "#/db/index.server";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server";
import { guildStore, indexTokens } from "#/guild-message/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { answerMcp, serverWith } from "#/mcp/index";
import type { toolRegistration } from "#/mcp/index";

import { registerSearchMessages } from "./search-messages.server.ts";

/** @hime5 web.test.features.search-messages.api.similar-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.search-messages.api.similar-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.search-messages.api.similar-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.search-messages.api.similar-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.search-messages.api.similar-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.search-messages.api.similar-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.search-messages.api.similar-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.search-messages.api.similar-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.search-messages.api.similar-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.search-messages.api.similar-server.sse-data */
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

/** @hime5 web.test.features.search-messages.api.similar-server.user */
const USER = "900";

const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) => db.select({ id: guild.id, wrappedKey: guild.wrappedKey }).from(guild)).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.findFirst(rows, ({ id }) => id === guildId))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.search-messages.api.similar-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.search-messages.api.similar-server.a-open-message */
const A_OPEN_MESSAGE = "1100";

/** @hime5 web.test.features.search-messages.api.similar-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.search-messages.api.similar-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.search-messages.api.similar-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.search-messages.api.similar-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.search-messages.api.similar-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.search-messages.api.similar-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

/** @hime5 web.test.features.search-messages.api.similar-server.same-words */
const SAME_WORDS = "来週のオフ会の集合場所";

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.search-messages.api.similar-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.search-messages.api.similar-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.search-messages.api.similar-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.search-messages.api.similar-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.search-messages.api.similar-server.nothing */
const SCENARIO_NOTHING = "0";

/** @hime5 web.test.features.search-messages.api.similar-server.staff-role */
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

/** @hime5 web.test.features.search-messages.api.similar-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: SCENARIO_NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: SCENARIO_NOTHING },
];

/** @hime5 web.test.features.search-messages.api.similar-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.search-messages.api.similar-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.search-messages.api.similar-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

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

/** @hime5 web.test.features.search-messages.api.similar-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.search-messages.api.similar-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.search-messages.api.similar-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.search-messages.api.similar-server.d-open */
const D_OPEN = "410";

const GUILDS: readonly ScenarioGuild[] = [
  {
    id: GUILD_A,
    consent: "granted",
    roles: { [GUILD_A]: READ, [MEMBER_ROLE]: SCENARIO_NOTHING, [STAFF_ROLE]: SCENARIO_NOTHING },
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

/** @hime5 web.test.features.search-messages.api.similar-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.search-messages.api.similar-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.search-messages.api.similar-server.seeded-at */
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

const userToolCaller = (registrations: readonly ReturnType<typeof toolRegistration>[]): CallTool =>
  toolCaller((request) => answerMcp(serverWith(registrations))(USER, request));

const decodeTexts = Schema.decodeUnknownEffect(
  Schema.Struct({ text: Schema.Array(Schema.String) }),
);

/** @hime5 web.test.features.search-messages.api.similar-server.embedded-texts */
const embeddedTexts: string[] = [];

/** @hime5 web.test.features.search-messages.api.similar-server.ramen-axis */
const RAMEN_AXIS = 0;

/** @hime5 web.test.features.search-messages.api.similar-server.cat-axis */
const CAT_AXIS = 1;

/** @hime5 web.test.features.search-messages.api.similar-server.other-axis */
const OTHER_AXIS = 2;

const axisOf = (text: string): number => {
  if (pipe(text, Str.includes("ラーメン")) || pipe(text, Str.includes("麺"))) {
    return RAMEN_AXIS;
  }
  if (pipe(text, Str.includes("猫"))) {
    return CAT_AXIS;
  }
  return OTHER_AXIS;
};

/** @hime5 web.test.features.search-messages.api.similar-server.full-weight */
const FULL_WEIGHT = 1;

/** @hime5 web.test.features.search-messages.api.similar-server.shared-axis */
const SHARED_AXIS = 3;

/** @hime5 web.test.features.search-messages.api.similar-server.shared-weight */
const SHARED_WEIGHT = 0.1;

/** @hime5 web.test.features.search-messages.api.similar-server.no-weight */
const NO_WEIGHT = 0;

const fakeEmbedding = (text: string): readonly number[] =>
  Array.makeBy(DIMENSIONS, (axis) => {
    if (axis === axisOf(text)) {
      return FULL_WEIGHT;
    }
    if (axis === SHARED_AXIS) {
      return SHARED_WEIGHT;
    }
    return NO_WEIGHT;
  });

const answerEmbedding = (inputs: unknown): Promise<Record<string, unknown>> =>
  Effect.runPromise(
    decodeTexts(inputs).pipe(
      Effect.tap(({ text }) =>
        Effect.sync(() => {
          embeddedTexts.push(...text);
        }),
      ),
      Effect.map(({ text }) => ({
        shape: [text.length, DIMENSIONS],
        data: pipe(
          text,
          Array.map((piece) => fakeEmbedding(piece)),
        ),
      })),
    ),
  );

/** @hime5 web.test.features.search-messages.api.similar-server.max-alarms */
const MAX_ALARMS = 30;

/** @hime5 web.test.features.search-messages.api.similar-server.run-alarms */
const runAlarms = Effect.promise(() => runDurableObjectAlarm(guildStore(GUILD_A))).pipe(
  Effect.repeat({ while: (ran) => ran, times: MAX_ALARMS }),
);

/** @hime5 web.test.features.search-messages.api.similar-server.drain-alarms */
const drainAlarms = Effect.promise(() => guildStore(GUILD_A).publish()).pipe(
  Effect.andThen(runAlarms),
  Effect.asVoid,
);

/** @hime5 web.test.features.search-messages.api.similar-server.similar-seed */
type SimilarSeed = Readonly<{ id: string; channelId: string; content: string }>;

/** @hime5 web.test.features.search-messages.api.similar-server.minute-ms */
const MINUTE_MS = 60_000;

const indexedOf = ({
  id,
  channelId,
  content,
}: SimilarSeed): Effect.Effect<IndexedMessage, never, Database> =>
  Effect.gen(function* seed() {
    const keys = yield* guildKeys(GUILD_A);
    const now = yield* DateTime.now.pipe(Effect.map(DateTime.toEpochMillis));
    const body = {
      authorName: "someone",
      mentions: [],
      content,
      attachments: [],
      embeds: [],
      stickers: [],
    };
    return {
      row: {
        id,
        channelId,
        authorId: "501",
        sealed: yield* sealMessage(body, keys.key, {
          guildId: GUILD_A,
          channelId,
          messageId: id,
        }),
        createdAt: now - MINUTE_MS,
        editedAt: Option.getOrNull(Option.none<number>()),
        describedWith: Option.getOrNull(Option.none<string>()),
      },
      tokens: yield* indexTokens({ key: keys.searchKey, texts: [content] }),
      phrases: { status: "pending" },
    };
  });

const writeMessages = (
  seeds: readonly Readonly<{ id: string; channelId: string; content: string }>[],
): Effect.Effect<void> =>
  Effect.forEach(seeds, (seed) => indexedOf(seed), { concurrency: 1 }).pipe(
    Effect.flatMap((messages) =>
      Effect.promise(() => guildStore(GUILD_A).write(messages, "overwrite")),
    ),
    withDatabase,
  );

const callTool = userToolCaller([registerSearchMessages]);

/** @hime5 web.test.features.search-messages.api.similar-server.ramen */
const RAMEN = "81";
/** @hime5 web.test.features.search-messages.api.similar-server.cat */
const CAT = "82";
/** @hime5 web.test.features.search-messages.api.similar-server.staff-ramen */
const STAFF_RAMEN = "83";
/** @hime5 web.test.features.search-messages.api.similar-server.n-o-t-h-i-n-g */
const NOTHING = 0;
/** @hime5 web.test.features.search-messages.api.similar-server.similar-page */
const SimilarPage = Schema.Struct({
  messages: Schema.Array(Schema.Struct({ id: Schema.String })),
  meaning: Schema.String,
  embedded: Schema.NullOr(Schema.Int),
  stored: Schema.NullOr(Schema.Int),
});

const decodeSimilar = Schema.decodeUnknownEffect(SimilarPage);

const findSimilar = (question: string): Effect.Effect<typeof SimilarPage.Type> =>
  callTool({ name: "search_messages", args: { serverId: GUILD_A, query: question } }).pipe(
    Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodeSimilar)),
    Effect.orDie,
  );

beforeAll(() => seedScenario());

beforeEach(({ discord, workersAi }) => {
  embeddedTexts.length = NOTHING;
  workersAi.mockImplementation((_model, inputs) => answerEmbedding(inputs));
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

it.live("finds messages by meaning only in the channels the user can read", () =>
  Effect.gen(function* byMeaning() {
    yield* writeMessages([
      { id: RAMEN, channelId: A_OPEN, content: "昨日のラーメンうまかった" },
      { id: CAT, channelId: A_OPEN, content: "うちの猫が寝てる" },
      { id: STAFF_RAMEN, channelId: A_STAFF, content: "ラーメン屋の裏話" },
    ]);
    yield* drainAlarms;
    const found = yield* findSimilar("麺類の話をしていたのは？");
    const ids = pipe(
      found.messages,
      Array.map(({ id }) => id),
    );

    expect(Array.head(ids)).toStrictEqual(Option.some(RAMEN));
    expect(ids).toContain(CAT);
    expect(ids).not.toContain(STAFF_RAMEN);
    expect(found.embedded).toBe(found.stored);
    expect(found.meaning).toBe("included");
  }),
);
