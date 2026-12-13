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

import { registerListReactions } from "./list-reactions.server.ts";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-outcome */
type ToolOutcome = Readonly<{
  text: string;
  isError: boolean;
  structured: Option.Option<unknown>;
}>;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.call-tool */
type CallTool = (
  call: Readonly<{ name: string; args: Readonly<Record<string, unknown>> }>,
) => Effect.Effect<ToolOutcome>;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-arguments */
const ToolArguments = Schema.Record(Schema.String, Schema.Unknown);

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-params */
const ToolParams = Schema.Struct({ name: Schema.String, arguments: ToolArguments });

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-call */
const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    jsonrpc: Schema.String,
    id: Schema.Finite,
    method: Schema.String,
    params: ToolParams,
  }),
);

const encodeToolCall = Schema.encodeEffect(ToolCall);

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.mcp-endpoint */
const MCP_ENDPOINT = "https://mirucord.test/mcp";

const requestOf = (body: string): Request =>
  new Request(MCP_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body,
  });

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.text-content */
const TextContent = Schema.Struct({ text: Schema.String });

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-result */
const ToolResult = Schema.Struct({
  content: Schema.Tuple([TextContent]),
  structuredContent: Schema.optionalKey(Schema.Unknown),
  isError: Schema.Boolean,
});

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.tool-response */
const ToolResponse = Schema.fromJsonString(Schema.Struct({ result: ToolResult }));

const decodeToolResponse = Schema.decodeEffect(ToolResponse);

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.sse-data */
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

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.user */
const USER = "900";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.guild-d */
const GUILD_D = "400";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.memberships */
const MEMBERSHIPS = [
  { guildId: GUILD_A, userId: USER, roles: [MEMBER_ROLE] },
  { guildId: GUILD_B, userId: USER, roles: [] },
  { guildId: GUILD_D, userId: USER, roles: [] },
];

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.not-found */
const NOT_FOUND = 404;

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.staff-role */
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

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.a-open-message */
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

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.d-open */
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

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.seeded-at */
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

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.same-words */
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

const callTool = userToolCaller([registerListReactions]);

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.post */
const POST = "811";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.poll */
const POLL = "812";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.gone */
const GONE = "813";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.secret */
const SECRET = "814";
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.answer */
const ANSWER = 1;

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.morning */
const MORNING = DateTime.makeUnsafe("2026-11-01T09:00:00Z");
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.noon */
const NOON = DateTime.makeUnsafe("2026-11-01T12:00:00Z");
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.no-live */
const NO_LIVE = Option.getOrNull(Option.none());
/** @hime5 web.test.features.list-reactions.api.list-reactions-server.no-emoji-id */
const NO_EMOJI_ID = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.page */
const Page = Schema.Struct({
  ingest: Schema.String,
  nextCursor: Schema.optionalKey(Schema.String),
  reactionTotal: Schema.Int,
  reactions: Schema.Array(
    Schema.Struct({ messageId: Schema.String, userId: Schema.String, emoji: Schema.String }),
  ),
  voteTotal: Schema.Int,
  votes: Schema.Array(Schema.Struct({ userId: Schema.String, answerId: Schema.Int })),
  live: Schema.NullOr(Schema.Unknown),
});
const decodePage = Schema.decodeUnknownEffect(Page);

const listReactions = (args: Readonly<Record<string, unknown>>): Effect.Effect<typeof Page.Type> =>
  callTool({ name: "list_reactions", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
    Effect.flatMap(decodePage),
    Effect.orDie,
  );

const usersOf = (reactions: (typeof Page.Type)["reactions"]): readonly string[] =>
  pipe(
    reactions,
    Array.map(({ userId }) => userId),
  );

const seedReactions = (): Promise<void> =>
  guildStore(GUILD_A).saveReactions([
    {
      kind: "add",
      messageId: POST,
      channelId: A_OPEN,
      userId: ALICE,
      messageAuthorId: BOB,
      emoji: "👍",
      burst: false,
      at: DateTime.toEpochMillis(MORNING),
    },
    {
      kind: "add",
      messageId: POST,
      channelId: A_OPEN,
      userId: CAROL,
      messageAuthorId: BOB,
      emoji: "miku:555",
      burst: false,
      at: DateTime.toEpochMillis(NOON),
    },
    {
      kind: "add",
      messageId: SECRET,
      channelId: A_STAFF,
      userId: ALICE,
      messageAuthorId: BOB,
      emoji: "👍",
      burst: false,
      at: DateTime.toEpochMillis(NOON),
    },
    {
      kind: "vote",
      messageId: POLL,
      channelId: A_OPEN,
      userId: CAROL,
      answerId: ANSWER,
      at: DateTime.toEpochMillis(NOON),
    },
  ]);

/** @hime5 web.test.features.list-reactions.api.list-reactions-server.seeded-scenario */
const seeded = Effect.promise(seedScenario).pipe(Effect.andThen(Effect.promise(seedReactions)));

beforeAll(() => Effect.runPromise(seeded));

beforeEach(({ discord }) => {
  for (const { guildId, userId, roles } of MEMBERSHIPS) {
    discord.reply(Routes.guildMember(guildId, userId), { roles });
  }
  discord.reply(Routes.channelMessage(A_OPEN, POLL), {
    author: { id: BOB },
    reactions: [{ emoji: { id: NO_EMOJI_ID, name: "👍" }, count_details: { burst: 0, normal: 2 } }],
    poll: { answers: [{ answer_id: ANSWER, poll_media: { text: "Yes" } }] },
  });
  discord.reply(Routes.channelMessageReaction(A_OPEN, POLL, "👍"), [{ id: ALICE }, { id: CAROL }]);
  discord.reply(Routes.pollAnswerVoters(A_OPEN, POLL, ANSWER), { users: [{ id: CAROL }] });
  discord.refuse(Routes.channelMessage(A_OPEN, GONE), NOT_FOUND);
});

it.effect("lists reactions and votes in the channels you can see, newest first", () =>
  Effect.gen(function* visible() {
    const page = yield* listReactions({ serverId: GUILD_A });

    expect(page).toStrictEqual({
      ingest: "consented",
      reactionTotal: 2,
      reactions: [
        { messageId: POST, userId: CAROL, emoji: "miku:555" },
        { messageId: POST, userId: ALICE, emoji: "👍" },
      ],
      voteTotal: 1,
      votes: [{ userId: CAROL, answerId: ANSWER }],
      live: NO_LIVE,
    });
  }),
);

it.effect("narrows to who reacted and to whose messages got reactions", () =>
  Effect.gen(function* narrowed() {
    const alice = yield* listReactions({ serverId: GUILD_A, userIds: [ALICE] });
    const toCarol = yield* listReactions({ serverId: GUILD_A, authorIds: [CAROL] });

    expect({ alice: alice.reactionTotal, toCarol: toCarol.reactionTotal }).toStrictEqual({
      alice: 1,
      toCarol: 0,
    });
  }),
);

it.effect("adds what Discord shows on a message now", () =>
  Effect.gen(function* live() {
    const { live: shown } = yield* listReactions({
      serverId: GUILD_A,
      message: { channelId: A_OPEN, messageId: POLL },
    });
    const { live: gone } = yield* listReactions({
      serverId: GUILD_A,
      message: { channelId: A_OPEN, messageId: GONE },
    });

    expect({ shown, gone }).toStrictEqual({
      shown: {
        authorId: BOB,
        reactions: [{ emoji: "👍", burst: false, userIds: [ALICE, CAROL] }],
        votes: [{ answerId: ANSWER, text: "Yes", userIds: [CAROL] }],
      },
      gone: NO_LIVE,
    });
  }),
);

it.effect("refuses a message in a channel you cannot see", () =>
  Effect.gen(function* hidden() {
    const { isError } = yield* callTool({
      name: "list_reactions",
      args: { serverId: GUILD_A, message: { channelId: A_STAFF, messageId: SECRET } },
    }).pipe(Effect.orDie);

    expect(isError).toBe(true);
  }),
);

it.effect("returns nothing before the admin consents", () =>
  Effect.gen(function* notConsented() {
    const { ingest, reactionTotal } = yield* listReactions({ serverId: GUILD_B });

    expect({ ingest, reactionTotal }).toStrictEqual({ ingest: "notConsented", reactionTotal: 0 });
  }),
);

it.effect("pages with the cursor it hands out and ends without one", () =>
  Effect.gen(function* paged() {
    const first = yield* listReactions({ serverId: GUILD_A, limit: 1 });
    const second = yield* listReactions({
      serverId: GUILD_A,
      limit: 1,
      cursor: first.nextCursor,
    });

    expect({
      first: usersOf(first.reactions),
      second: usersOf(second.reactions),
      hasMore: [
        Option.isSome(Option.fromUndefinedOr(first.nextCursor)),
        Option.isSome(Option.fromUndefinedOr(second.nextCursor)),
      ],
    }).toStrictEqual({ first: [CAROL], second: [ALICE], hasMore: [true, false] });
  }),
);
