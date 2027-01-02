import { it, afterAll, afterEach, beforeAll, beforeEach, expect } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { discordMessageSchema } from "@repo/shared-util-discord";
import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe, Schema, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, channel, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { forgetMessages, refreshMessages, storeGatewayMessages } from "./gateway-jobs.server.ts";

const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.guild-channel */
type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.unbounded */
const UNBOUNDED = Option.getOrNull(Option.none<number>());

const storedIdsIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).idsBetween(channelId, { from: UNBOUNDED, upTo: UNBOUNDED }),
  );

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.seeded */
const GUILD_MESSAGES_SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.seeded-at */
const GUILD_MESSAGES_SEEDED_AT = DateTime.toEpochMillis(GUILD_MESSAGES_SEEDED);

const storedMessage = (
  row: Pick<StoredRow, "id" | "channelId"> & Partial<StoredRow>,
): IndexedMessage => ({
  row: {
    authorId: OWNER,
    sealed: "sealed",
    createdAt: GUILD_MESSAGES_SEEDED_AT,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
    ...row,
  },
  tokens: [],
  phrases: { status: "pending" },
});

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.text-channel */
const TEXT_CHANNEL = ChannelType.GuildText;

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.guild */
const GUILD = "700";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.channel */
const CHANNEL = "710";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.other-channel */
const OTHER_CHANNEL = "720";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.forgotten */
const FORGOTTEN = "711";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.vanished */
const VANISHED = "712";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.posted */
const POSTED = "713";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.delivered */
const DELIVERED = "714";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.elsewhere */
const ELSEWHERE = "721";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.not-found */
const NOT_FOUND = 404;
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.listed-from */
const LISTED_FROM = "711";
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.unknown-message */
const UNKNOWN_MESSAGE = 10_008;
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.default-type */
const DEFAULT_TYPE = 0;
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.edited-never */
const EDITED_NEVER: string | null = Option.getOrNull(Option.none<string>());
/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.s-e-e-d-e-d */
const SEEDED = [
  { id: FORGOTTEN, channelId: CHANNEL },
  { id: VANISHED, channelId: CHANNEL },
  { id: ELSEWHERE, channelId: OTHER_CHANNEL },
] as const;

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.posted-message */
const POSTED_MESSAGE = {
  id: POSTED,
  type: DEFAULT_TYPE,
  content: `message ${POSTED}`,
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: EDITED_NEVER,
  author: { id: OWNER, username: "someone" },
  attachments: [],
};

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.network */
const network = setupNetwork();

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.lookups */
const lookups: string[] = [];

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.seed */
const seed = Effect.gen(function* seed() {
  const wrappedKey = yield* createGuildKey;
  const channelRows = pipe(
    [CHANNEL, OTHER_CHANNEL],
    Array.map((id) => ({
      id,
      guildId: GUILD,
      name: `channel ${id}`,
      type: TEXT_CHANNEL,
      permissionOverwrites: [],
    })),
  );
  yield* atomic((db) => [
    db
      .insert(guild)
      .values({ id: GUILD, name: "guild", ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
    db.insert(channel).values(channelRows),
    db.insert(ingestConsent).values({
      guildId: GUILD,
      grantedBy: OWNER,
      grantedAt: SEEDED_AT,
      noticeChannelId: CHANNEL,
    }),
  ]);
  yield* putMessages({
    guildId: GUILD,
    messages: pipe(
      SEEDED,
      Array.map((row) => storedMessage(row)),
    ),
  });
});

/** @hime5 web.test.features.ingest-messages.api.gateway-jobs-server.stored-ids */
const storedIds = Effect.forEach(
  [CHANNEL, OTHER_CHANNEL],
  (channelId) => storedIdsIn({ guildId: GUILD, channelId }),
  { concurrency: 1 },
).pipe(Effect.map((channels) => new Set(channels.flat())));

beforeAll(() => {
  network.enable();
  return Effect.runPromise(seed.pipe(withDatabase));
});

beforeEach(() => {
  network.use(
    http.get(`https://discord.com/api/v10/channels/${CHANNEL}/messages`, ({ request }) => {
      lookups.push(new URL(request.url).search);
      return HttpResponse.json([POSTED_MESSAGE]);
    }),
    http.get(`https://discord.com/api/v10/channels/${CHANNEL}/messages/${POSTED}`, () => {
      lookups.push(POSTED);
      return HttpResponse.json(POSTED_MESSAGE);
    }),
    http.get(`https://discord.com/api/v10/channels/${CHANNEL}/messages/${VANISHED}`, () => {
      lookups.push(VANISHED);
      return HttpResponse.json(
        { message: "Unknown Message", code: UNKNOWN_MESSAGE },
        { status: NOT_FOUND },
      );
    }),
  );
});

afterEach(() => {
  lookups.length = 0;
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("forgets deleted messages only in the channel the event names", () =>
  Effect.gen(function* forget() {
    yield* forgetMessages({
      kind: "forget",
      guildId: GUILD,
      channelId: CHANNEL,
      messageIds: [FORGOTTEN, ELSEWHERE],
    });
    const stored = yield* storedIds;

    expect(stored.has(FORGOTTEN)).toBe(false);
    expect(stored.has(ELSEWHERE)).toBe(true);
  }).pipe(withDatabase),
);

it.effect("stores a refreshed message and forgets one Discord no longer has", () =>
  Effect.gen(function* refresh() {
    yield* refreshMessages({
      kind: "refresh",
      guildId: GUILD,
      channelId: CHANNEL,
      messageIds: [POSTED, VANISHED],
    });
    const stored = yield* storedIds;

    expect(stored.has(POSTED)).toBe(true);
    expect(stored.has(VANISHED)).toBe(false);
    expect(lookups).toStrictEqual([`?after=${LISTED_FROM}&limit=100`, VANISHED]);
  }).pipe(withDatabase),
);

it.effect("stores a message delivered with its body without asking Discord again", () =>
  Effect.gen(function* store() {
    const message = yield* Schema.decodeEffect(discordMessageSchema())({
      ...POSTED_MESSAGE,
      id: DELIVERED,
      content: `message ${DELIVERED}`,
    }).pipe(Effect.orDie);
    yield* storeGatewayMessages({
      kind: "store",
      guildId: GUILD,
      channelId: CHANNEL,
      messages: [message],
    });
    const stored = yield* storedIds;

    expect(stored.has(DELIVERED)).toBe(true);
    expect(lookups).toStrictEqual([]);
  }).pipe(withDatabase),
);
