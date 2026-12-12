import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, expect, vi } from "vite-plus/test";

import { channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import {
  consentedGuild,
  putMessages,
  storedIdsIn,
  storedMessage,
  TEXT_CHANNEL,
  withDatabase,
} from "#/test-support/index.test.support";

import { ingestChannel } from "./ingest-channel.server.ts";

/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.owner */
const OWNER = "901";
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
/** @hime5 web.test.features.ingest-messages.api.ingest-channel-server.seeded-at */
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
  db.select({ oldest: channel.oldestMessageId }).from(channel).where(eq(channel.id, BACKFILLING)),
).pipe(Effect.map((rows) => Option.flatMapNullishOr(Array.head(rows), ({ oldest }) => oldest)));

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
