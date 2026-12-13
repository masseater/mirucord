import { it, beforeAll, beforeEach, expect } from "@effect/vitest";
import { runDurableObjectAlarm } from "cloudflare:test";
import { Routes, ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import {
  Array,
  DateTime,
  Effect,
  Option,
  pipe,
  String as Str,
  Schema,
  Record,
  Layer,
} from "effect";

import { sealMessage, openGuildKeys, createGuildKey } from "#/crypto/index.server";
import type { Database } from "#/db/index.server";
import { query, guild, channel, role, ingestConsent, databaseLayer } from "#/db/index.server";
import { guildStore, indexTokens, phraseHashes } from "#/guild-message/index.server";
import type { IndexedMessage, PhraseState } from "#/guild-message/index.server";
import { answerMcp, serverWith } from "#/mcp/index";
import type { toolRegistration } from "#/mcp/index";

import { registerGetServer } from "./get-server.server.ts";
import { ListServerPhrasesOutput } from "./server-phrases-output.ts";

/** @hime5 web.test.features.get-server.api.phrases-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.get-server.api.phrases-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.get-server.api.phrases-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.get-server.api.phrases-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.get-server.api.phrases-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.get-server.api.phrases-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.get-server.api.phrases-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.get-server.api.phrases-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.get-server.api.phrases-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.get-server.api.phrases-server.sse-data */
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

/** @hime5 web.test.features.get-server.api.phrases-server.user */
const USER = "900";

const userToolCaller = (registrations: readonly ReturnType<typeof toolRegistration>[]): CallTool =>
  toolCaller((request) => answerMcp(serverWith(registrations))(USER, request));

/** @hime5 web.test.features.get-server.api.phrases-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.get-server.api.phrases-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.get-server.api.phrases-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.get-server.api.phrases-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.get-server.api.phrases-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.get-server.api.phrases-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.get-server.api.phrases-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) => db.select({ id: guild.id, wrappedKey: guild.wrappedKey }).from(guild)).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.findFirst(rows, ({ id }) => id === guildId))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.get-server.api.phrases-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.get-server.api.phrases-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.get-server.api.phrases-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.get-server.api.phrases-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.get-server.api.phrases-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.get-server.api.phrases-server.staff-role */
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

/** @hime5 web.test.features.get-server.api.phrases-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.get-server.api.phrases-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.get-server.api.phrases-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.get-server.api.phrases-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.get-server.api.phrases-server.a-open-message */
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

/** @hime5 web.test.features.get-server.api.phrases-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.get-server.api.phrases-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.get-server.api.phrases-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.get-server.api.phrases-server.d-open */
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

/** @hime5 web.test.features.get-server.api.phrases-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.get-server.api.phrases-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.get-server.api.phrases-server.seeded-at */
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

/** @hime5 web.test.features.get-server.api.phrases-server.same-words */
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

const callTool = userToolCaller([registerGetServer]);

const decodePhrases = Schema.decodeUnknownEffect(ListServerPhrasesOutput);

/** @hime5 web.test.features.get-server.api.phrases-server.list-phrases */
const listPhrases = callTool({
  name: "get_server",
  args: { serverId: GUILD_A },
}).pipe(
  Effect.flatMap(({ structured }) => structured.pipe(Option.getOrUndefined, decodePhrases)),
  Effect.map(({ phrases }) => phrases),
  Effect.orDie,
);

/** @hime5 web.test.features.get-server.api.phrases-server.model-answers */
type ModelAnswers = Readonly<{ common: string; note: string }>;

/** @hime5 web.test.features.get-server.api.phrases-server.model-reply */
type ModelReply = Readonly<{ choices: readonly Readonly<{ message: { content: string } }>[] }>;

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

/** @hime5 web.test.features.get-server.api.phrases-server.prompts */
const prompts: string[] = [];

const answerFor = (
  { common, note }: ModelAnswers,
  prompt: string,
): Effect.Effect<string, Schema.SchemaError> => {
  if (pipe(prompt, Str.includes(`「${common}」`))) {
    return encodeJson({ type: "common", note: "" });
  }
  return encodeJson({ type: "server", note });
};

const answerModel = (answers: ModelAnswers, inputs: unknown): Effect.Effect<ModelReply> =>
  Effect.gen(function* answered() {
    const prompt = yield* encodeJson(inputs);
    prompts.push(prompt);
    const answer = yield* answerFor(answers, prompt);
    const content = pipe(["```json", answer, "```"], Array.join("\n"));
    return { choices: [{ message: { content } }] };
  }).pipe(Effect.orDie);

/** @hime5 web.test.features.get-server.api.phrases-server.erased-author */
const ERASED_AUTHOR = "501";
/** @hime5 web.test.features.get-server.api.phrases-server.people */
const PEOPLE = [ERASED_AUTHOR, "502", "503", ERASED_AUTHOR, "502"];
/** @hime5 web.test.features.get-server.api.phrases-server.open-phrase */
const OPEN_PHRASE = "ぷり";
/** @hime5 web.test.features.get-server.api.phrases-server.staff-phrase */
const STAFF_PHRASE = "ひみつ";
/** @hime5 web.test.features.get-server.api.phrases-server.common-phrase */
const COMMON_PHRASE = "うん";
/** @hime5 web.test.features.get-server.api.phrases-server.note-suffix */
const NOTE_SUFFIX = "を挨拶のように使う";
/** @hime5 web.test.features.get-server.api.phrases-server.once */
const ONCE = 1;
/** @hime5 web.test.features.get-server.api.phrases-server.emoji */
const EMOJI = "<:aza_2:1234>";
/** @hime5 web.test.features.get-server.api.phrases-server.minute-ms */
const MINUTE_MS = 60_000;

/** @hime5 web.test.features.get-server.api.phrases-server.seed */
type Seed = Readonly<{
  prefix: string;
  channelId: string;
  content: string;
  phrases: (
    hashes: Extract<PhraseState, Readonly<{ status: "extracted" }>>["hashes"],
  ) => PhraseState;
}>;

const extracted: Seed["phrases"] = (hashes) => ({ status: "extracted", hashes });
const pending: Seed["phrases"] = () => ({ status: "pending" });

const seedMessages = ({ prefix, channelId, content, phrases }: Seed): Effect.Effect<void> =>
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
    const hashes = yield* phraseHashes({ ...keys, source: body });
    const messages = yield* Effect.forEach(
      PEOPLE,
      (authorId, index): Effect.Effect<IndexedMessage> =>
        Effect.all(
          {
            sealed: sealMessage(body, keys.key, {
              guildId: GUILD_A,
              channelId,
              messageId: `${prefix}${index}`,
            }),
            tokens: indexTokens({ key: keys.searchKey, texts: [content] }),
          },
          { concurrency: 1 },
        ).pipe(
          Effect.map(({ sealed, tokens }) => ({
            row: {
              id: `${prefix}${index}`,
              channelId,
              authorId,
              sealed,
              createdAt: now - MINUTE_MS * (PEOPLE.length - index),
              editedAt: Option.getOrNull(Option.none<number>()),
              describedWith: Option.getOrNull(Option.none<string>()),
            },
            tokens,
            phrases: phrases(hashes),
          })),
        ),
      { concurrency: 1 },
    );
    yield* Effect.promise(() => guildStore(GUILD_A).write(messages, "overwrite"));
  }).pipe(withDatabase);

const SEEDS: readonly Seed[] = [
  { prefix: "71", channelId: A_OPEN, content: OPEN_PHRASE, phrases: extracted },
  { prefix: "72", channelId: A_STAFF, content: STAFF_PHRASE, phrases: extracted },
  { prefix: "73", channelId: A_OPEN, content: EMOJI, phrases: pending },
  { prefix: "74", channelId: A_OPEN, content: COMMON_PHRASE, phrases: extracted },
];

/** @hime5 web.test.features.get-server.api.phrases-server.publish-all */
const publishAll = Effect.promise(() => guildStore(GUILD_A).publish());

beforeAll(() => {
  const seedAll = Effect.forEach(SEEDS, (seed) => seedMessages(seed), { concurrency: 1 });
  return Effect.runPromise(
    Effect.promise(seedScenario).pipe(Effect.andThen(seedAll), Effect.andThen(publishAll)),
  );
});

beforeEach(({ discord, workersAi }) => {
  workersAi.mockImplementation((_model, inputs) =>
    Effect.runPromise(
      answerModel({ common: COMMON_PHRASE, note: `${OPEN_PHRASE}${NOTE_SUFFIX}` }, inputs),
    ),
  );
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
});

it.effect("lists what several members repeat in channels the user can read", () =>
  Effect.gen(function* repeated() {
    const phrases = yield* listPhrases;

    expect(
      pipe(
        phrases,
        Array.map(({ kind, phrase, uses, people }) => ({ kind, phrase, uses, people })),
      ),
    ).toContainEqual({ kind: "text", phrase: OPEN_PHRASE, uses: PEOPLE.length, people: 3 });
    expect(
      pipe(
        phrases,
        Array.map(({ phrase }) => phrase),
      ),
    ).not.toContain(STAFF_PHRASE);
    expect(
      pipe(
        phrases,
        Array.map(({ phrase }) => phrase),
      ),
    ).not.toContain(COMMON_PHRASE);
    expect(
      pipe(
        phrases,
        Array.filter(({ phrase }) => phrase === OPEN_PHRASE),
        Array.map(({ note }) => note),
      ),
    ).toStrictEqual([`${OPEN_PHRASE}${NOTE_SUFFIX}`]);
    expect(
      pipe(
        phrases,
        Array.filter(({ phrase }) => phrase === OPEN_PHRASE),
        Array.flatMap(({ examples }) =>
          pipe(
            examples,
            Array.flatMap((example) => Option.toArray(Array.last(example))),
          ),
        ),
      ),
    ).toStrictEqual([OPEN_PHRASE, OPEN_PHRASE]);
  }),
);

it.effect("writes each note once and reuses it on the next call", () =>
  Effect.gen(function* reused() {
    yield* listPhrases;
    yield* listPhrases;

    expect(
      pipe(
        prompts,
        Array.filter((prompt) => pipe(prompt, Str.includes(`「${OPEN_PHRASE}」`))),
      ),
    ).toHaveLength(ONCE);
  }),
);

it.effect("counts messages stored before phrases were extracted once they are backfilled", () =>
  Effect.gen(function* backfilled() {
    yield* listPhrases;
    yield* Effect.promise(() => runDurableObjectAlarm(guildStore(GUILD_A)));
    const phrases = yield* listPhrases;

    expect(
      pipe(
        phrases,
        Array.map(({ kind, phrase }) => ({ kind, phrase })),
      ),
    ).toContainEqual({
      kind: "emoji",
      phrase: ":aza_2:",
    });
  }),
);

it.effect("drops a phrase once an erased author's uses no longer reach the threshold", () =>
  Effect.gen(function* erased() {
    yield* listPhrases;
    yield* Effect.promise(() => guildStore(GUILD_A).eraseAuthor(ERASED_AUTHOR));
    const phrases = yield* listPhrases;

    expect(
      pipe(
        phrases,
        Array.map(({ phrase }) => phrase),
      ),
    ).toStrictEqual([]);
  }),
);
