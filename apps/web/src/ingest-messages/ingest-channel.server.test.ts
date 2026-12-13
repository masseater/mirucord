import { it, afterAll, afterEach, beforeAll, expect, vi } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey } from "#/crypto/index.server";
import { channel, query, atomic, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { ingestChannel } from "./ingest-channel.server.ts";

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.guild-channel */
type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

const consentedGuild = ({
  guildId,
  channelId,
}: GuildChannel): Effect.Effect<void, never, Database> =>
  createGuildKey.pipe(
    Effect.flatMap((wrappedKey) =>
      atomic((db) => [
        db.insert(guild).values({
          id: guildId,
          name: "guild",
          ownerId: OWNER,
          wrappedKey,
          joinedAt: DateTime.toDate(SEEDED),
        }),
        db.insert(ingestConsent).values({
          guildId,
          grantedBy: OWNER,
          grantedAt: DateTime.toDate(SEEDED),
          noticeChannelId: channelId,
        }),
      ]),
    ),
    Effect.asVoid,
  );

const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.unbounded */
const UNBOUNDED = Option.getOrNull(Option.none<number>());

const storedIdsIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).idsBetween(channelId, { from: UNBOUNDED, upTo: UNBOUNDED }),
  );

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.seeded-at */
const GUILD_MESSAGES_SEEDED_AT = DateTime.toEpochMillis(SEEDED);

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

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.text-channel */
const TEXT_CHANNEL = ChannelType.GuildText;

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.guild */
const GUILD = "700";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.channel */
const CHANNEL = "710";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.deleted */
const DELETED = "7900";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.kept */
const KEPT = "7950";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.latest-start */
const LATEST_START = 90_000;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.unit */
const UNIT = 1;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.page-size */
const PAGE_SIZE = 100;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.default-type */
const DEFAULT_TYPE = 0;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2015-01-01T00:00:00Z"));

const discordMessage = (id: string): unknown => ({
  id,
  type: DEFAULT_TYPE,
  content: `message ${id}`,
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  attachments: [],
});

const fullPage = (start: number): readonly unknown[] =>
  Array.makeBy(PAGE_SIZE, (offset) => discordMessage(String(start + offset)));

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.network */
const network = setupNetwork();

const seed: Effect.Effect<void, never, Database> = Effect.gen(function* seedChannel() {
  yield* consentedGuild({ guildId: GUILD, channelId: CHANNEL });
  yield* query((db) =>
    db.insert(channel).values({
      id: CHANNEL,
      guildId: GUILD,
      name: "channel",
      type: TEXT_CHANNEL,
      permissionOverwrites: [],
      backfill: "done",
    }),
  );
  const messages = pipe(
    [DELETED, KEPT],
    Array.map((id) => storedMessage({ id, channelId: CHANNEL, createdAt: SEEDED_AT.getTime() })),
  );
  yield* putMessages({ guildId: GUILD, messages });
});

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.stored-ids */
const storedIds = storedIdsIn({ guildId: GUILD, channelId: CHANNEL }).pipe(
  Effect.map((ids) => new Set(ids)),
);

beforeAll(() => {
  network.enable();
  return Effect.runPromise(seed.pipe(withDatabase));
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("forgets a stored message missing from a channel's whole latest history", () =>
  Effect.gen(function* forgetMissing() {
    network.use(
      http.get("https://discord.com/api/v10/channels/:channelId/messages", () =>
        HttpResponse.json([discordMessage(KEPT)]),
      ),
    );
    yield* ingestChannel({ guildId: GUILD, channelId: CHANNEL });
    const stored = yield* storedIds;

    expect(stored.has(DELETED)).toBe(false);
    expect(stored.has(KEPT)).toBe(true);
  }).pipe(withDatabase),
);

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.backfilling */
const BACKFILLING = "720";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.backfill-cursor */
const BACKFILL_CURSOR = "60000";
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.older-start */
const OLDER_START = 50_000;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.backfill-pages */
const BACKFILL_PAGES = 5;
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.stale-cursor */
const STALE_CURSOR = String(OLDER_START - PAGE_SIZE * (BACKFILL_PAGES - UNIT));

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.seed-backfilling */
const seedBackfilling = query((db) =>
  db.insert(channel).values({
    id: BACKFILLING,
    guildId: GUILD,
    name: "backfilling",
    type: TEXT_CHANNEL,
    permissionOverwrites: [],
    newestMessageId: String(LATEST_START),
    oldestMessageId: BACKFILL_CURSOR,
    backfill: "pending",
  }),
);

const answerHistory = (): void => {
  network.use(
    http.get("https://discord.com/api/v10/channels/:channelId/messages", ({ request }) => {
      const before = new URL(request.url).searchParams.get("before");
      return HttpResponse.json(
        Option.match(Option.fromNullOr(before), {
          onNone: () => fullPage(LATEST_START),
          onSome: (cursor) => fullPage(Math.min(Number(cursor), OLDER_START) - PAGE_SIZE),
        }),
      );
    }),
  );
};

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.saved-oldest */
const savedOldest = query((db) =>
  db.select({ id: channel.id, oldest: channel.oldestMessageId }).from(channel),
).pipe(
  Effect.map((rows) =>
    Option.flatMapNullishOr(
      Array.findFirst(rows, ({ id }) => id === BACKFILLING),
      ({ oldest }) => oldest,
    ),
  ),
);

it.effect("queues the next run of a channel whose history is still pending", () =>
  Effect.gen(function* chainBackfill() {
    yield* seedBackfilling;
    answerHistory();
    const sendBatch = vi.spyOn(env.INGEST, "sendBatch");
    yield* ingestChannel({ guildId: GUILD, channelId: BACKFILLING });
    const oldest = yield* savedOldest;

    expect(Option.isSome(oldest)).toBe(true);
    expect(sendBatch).toHaveBeenCalledWith([
      {
        body: {
          guildId: GUILD,
          channelId: BACKFILLING,
          resumeBefore: Option.getOrThrow(oldest),
        },
      },
    ]);
  }).pipe(withDatabase),
);

it.effect("drops a queued run whose history was already advanced by another run", () =>
  Effect.gen(function* dropSuperseded() {
    answerHistory();
    const before = yield* savedOldest;
    const sendBatch = vi.spyOn(env.INGEST, "sendBatch");
    yield* ingestChannel({ guildId: GUILD, channelId: BACKFILLING, resumeBefore: STALE_CURSOR });
    const oldest = yield* savedOldest;

    expect(oldest).toStrictEqual(before);
    expect(sendBatch).not.toHaveBeenCalled();
  }).pipe(withDatabase),
);
