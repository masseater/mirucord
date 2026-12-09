import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { Array, Effect, Option, pipe, Schema } from "effect";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import {
  A_OPEN,
  A_OPEN_MESSAGE,
  A_PRIVATE_THREAD,
  A_STAFF,
  A_STAFF_THREAD,
  B_OPEN,
  discordMembers,
  GUILD_A,
  GUILD_B,
  GUILD_C,
  GUILD_D,
  D_OPEN,
  SAME_WORDS,
  seedScenario,
  USER,
} from "#/shared/guild-message/index.test.support";
import { idsOf, readIngestOf, toolCaller } from "#/shared/mcp/index.test.support";
import type { ToolOutcome } from "#/shared/mcp/index.test.support";

import { buildServer } from "./mcp-tools.server.ts";

const callTool = toolCaller(() => buildServer(USER));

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

/** @hime5 web.test.app.server.mcp-tools-server.network */
const network = setupNetwork();

beforeAll(() => {
  network.enable();
  network.use(discordMembers);
  return seedScenario();
});

afterAll(() => {
  network.disable();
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
