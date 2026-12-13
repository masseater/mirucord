import { it, beforeEach, expect, vi } from "@effect/vitest";
import { env } from "cloudflare:workers";
import { ChannelType } from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Exit, pipe, Option, Layer } from "effect";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, channel, query, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { requestWithdrawal, withdrawGuild } from "#/guild-ingest/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { ingestDeliveries } from "./ingest-queue.server.ts";

const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

const storedCount = (guildId: string): Effect.Effect<number> =>
  Effect.promise(() => guildStore(guildId).count());

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.seeded-at */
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

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.text-channel */
const TEXT_CHANNEL = ChannelType.GuildText;

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.stored */
const STORED = 150;
/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.first-attempt */
const FIRST_ATTEMPT = 1;
/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.last-attempt */
const LAST_ATTEMPT = 6;
/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.handled */
const handled = { acked: 0, retried: 0 };
/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.once */
const ONCE = 1;
/** @hime5 web.test.features.ingest-messages.api.withdraw-guild-server.never */
const NEVER = 0;

const seedGuild = (guildId: string): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seed() {
    const wrappedKey = yield* createGuildKey;
    const channelId = `${guildId}0`;
    yield* atomic((db) => [
      db
        .insert(guild)
        .values({ id: guildId, name: guildId, ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
      db.insert(ingestConsent).values({
        guildId,
        grantedBy: OWNER,
        grantedAt: SEEDED_AT,
        noticeChannelId: channelId,
      }),
      db.insert(channel).values({
        id: channelId,
        guildId,
        name: channelId,
        type: TEXT_CHANNEL,
        permissionOverwrites: [],
      }),
    ]);
    const messages = Array.makeBy(STORED, (index) =>
      storedMessage({ id: `${guildId}-${String(index)}`, channelId }),
    );
    yield* putMessages({ guildId, messages });
  });

const rowsOf = (
  guildId: string,
): Effect.Effect<Readonly<{ consents: number; messages: number }>, never, Database> =>
  Effect.all(
    {
      consents: query((db) =>
        db.select().from(ingestConsent).where(eq(ingestConsent.guildId, guildId)),
      ),
      messages: storedCount(guildId),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.map(({ consents, messages }) => ({
      consents: consents.length,
      messages,
    })),
  );

const breakGuildArchive = (): void => {
  vi.spyOn(env.GUILD_ARCHIVE, "getByName").mockImplementation(() => {
    throw new Error("guild store unavailable");
  });
};

const stateOf = (guildId: string): Effect.Effect<readonly string[], never, Database> =>
  query((db) =>
    db
      .select({ state: ingestConsent.state })
      .from(ingestConsent)
      .where(eq(ingestConsent.guildId, guildId)),
  ).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ state }) => state),
      ),
    ),
  );

const deliverWithdrawal = (guildId: string, attempts: number): Effect.Effect<void> =>
  ingestDeliveries([
    {
      body: { kind: "withdraw", guildId },
      attempts,
      ack: (): void => {
        handled.acked += ONCE;
      },
      retry: (): void => {
        handled.retried += ONCE;
      },
    },
  ]).pipe(withDatabase);

beforeEach(() => {
  handled.acked = NEVER;
  handled.retried = NEVER;
});

it.effect("removes every message before the consent goes away", () =>
  Effect.gen(function* withdrawn() {
    const guildId = "800";
    yield* seedGuild(guildId);
    yield* withdrawGuild(guildId);
    const rows = yield* rowsOf(guildId);

    expect(rows).toStrictEqual({ consents: 0, messages: 0 });
  }).pipe(withDatabase),
);

it.effect("keeps the consent when the stored data could not be removed", () =>
  Effect.gen(function* failed() {
    const guildId = "810";
    yield* seedGuild(guildId);
    breakGuildArchive();
    const exit = yield* Effect.exit(withdrawGuild(guildId));
    vi.restoreAllMocks();

    expect(Exit.isFailure(exit)).toBe(true);

    const rows = yield* rowsOf(guildId);

    expect(rows).toStrictEqual({ consents: 1, messages: STORED });
  }).pipe(withDatabase),
);

it.effect("marks the consent as withdrawing and queues the deletion", () =>
  Effect.gen(function* requested() {
    const guildId = "830";
    yield* seedGuild(guildId);
    const send = vi.spyOn(env.INGEST, "send");
    yield* requestWithdrawal(guildId);
    const state = yield* stateOf(guildId);

    expect(state).toStrictEqual(["withdrawing"]);
    expect(send).toHaveBeenCalledWith({ kind: "withdraw", guildId });

    const rows = yield* rowsOf(guildId);

    expect(rows).toStrictEqual({ consents: 1, messages: STORED });
  }).pipe(withDatabase),
);

it.effect("deletes everything when the queued withdrawal runs", () =>
  Effect.gen(function* queued() {
    const guildId = "840";
    yield* seedGuild(guildId);
    yield* requestWithdrawal(guildId);
    yield* deliverWithdrawal(guildId, FIRST_ATTEMPT);

    expect(handled).toStrictEqual({ acked: ONCE, retried: NEVER });

    const rows = yield* rowsOf(guildId);

    expect(rows).toStrictEqual({ consents: 0, messages: 0 });
  }).pipe(withDatabase),
);

it.effect("gives the consent back when the queued withdrawal keeps failing", () =>
  Effect.gen(function* abandoned() {
    const guildId = "850";
    yield* seedGuild(guildId);
    yield* requestWithdrawal(guildId);
    breakGuildArchive();
    yield* deliverWithdrawal(guildId, LAST_ATTEMPT);
    vi.restoreAllMocks();

    expect(handled).toStrictEqual({ acked: NEVER, retried: ONCE });

    const restored = yield* Effect.all(
      { state: stateOf(guildId), rows: rowsOf(guildId) },
      { concurrency: 1 },
    );

    expect(restored).toStrictEqual({
      state: ["granted"],
      rows: { consents: 1, messages: STORED },
    });
  }).pipe(withDatabase),
);
