import { it } from "@effect/vitest";
import { gatewayJobSchema, signGatewayEvent } from "@repo/ingest-util-gateway-contract";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { DateTime, Effect, Schema, Option, Layer } from "effect";
import type { Duration } from "effect";
import { beforeEach, expect, vi } from "vite-plus/test";

import { createGuildKey } from "#/crypto/index.server";
import { query, guild, atomic, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { receiveGatewayEvent } from "./gateway-event.server.ts";

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.guild-channel */
type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.seeded */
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

const storedCount = (guildId: string): Effect.Effect<number> =>
  Effect.promise(() => guildStore(guildId).count());

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.seeded-at */
const SEEDED_AT = DateTime.toEpochMillis(SEEDED);

const storedMessage = (
  row: Pick<StoredRow, "id" | "channelId"> & Partial<StoredRow>,
): IndexedMessage => ({
  row: {
    authorId: OWNER,
    sealed: "sealed",
    createdAt: SEEDED_AT,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
    ...row,
  },
  tokens: [],
  phrases: { status: "pending" },
});

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.gateway-event */
type GatewayEvent = Readonly<{ body: string; headers: Readonly<Record<string, string>> }>;

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.processed */
const PROCESSED = 200;
/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.nothing-stored */
const NOTHING_STORED = 0;
/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.bad-request */
const BAD_REQUEST = 400;
/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.unauthorized */
const UNAUTHORIZED = 401;
const STALE_BY: Duration.Input = "10 minutes";

const encodeJson = Schema.encodeUnknownEffect(Schema.fromJsonString(gatewayJobSchema()));

/** @hime5 web.test.features.ingest-messages.api.gateway-event-server.job */
const JOB = { kind: "forget", guildId: "700", channelId: "710", messageIds: ["711"] } as const;

const signedRequest = (
  body: string,
  sentAt: DateTime.Utc,
  botToken: string,
): Effect.Effect<GatewayEvent> =>
  Effect.sync(() => ({
    body,
    headers: signGatewayEvent({ botToken, id: "test-event", sentAt, body }),
  }));

const statusOf = (event: GatewayEvent): Effect.Effect<number> =>
  receiveGatewayEvent(event).pipe(
    Effect.map(({ status }) => status),
    withDatabase,
  );

beforeEach(() => {
  vi.spyOn(env.INGEST, "send").mockResolvedValue({
    metadata: { metrics: { backlogCount: 0, backlogBytes: 0 } },
  });
});

it.live("processes a signed gateway event without the queue", () =>
  Effect.gen(function* signedEvent() {
    const now = yield* DateTime.now;
    const send = vi.spyOn(env.INGEST, "send");
    const body = yield* encodeJson(JOB).pipe(Effect.orDie);
    const event = yield* signedRequest(body, now, env.DISCORD_BOT_TOKEN);
    const status = yield* statusOf(event);

    expect(status).toBe(PROCESSED);
    expect(send).not.toHaveBeenCalled();
  }),
);

it.live("rejects an event signed with another token", () =>
  Effect.gen(function* forgedEvent() {
    const now = yield* DateTime.now;
    const send = vi.spyOn(env.INGEST, "send");
    const body = yield* encodeJson(JOB).pipe(Effect.orDie);
    const event = yield* signedRequest(body, now, "another-token");
    const status = yield* statusOf(event);

    expect(status).toBe(UNAUTHORIZED);
    expect(send).not.toHaveBeenCalled();
  }),
);

it.live("rejects a replayed event", () =>
  Effect.gen(function* staleEvent() {
    const now = yield* DateTime.now;
    const sentAt = DateTime.subtractDuration(now, STALE_BY);
    const body = yield* encodeJson(JOB).pipe(Effect.orDie);
    const event = yield* signedRequest(body, sentAt, env.DISCORD_BOT_TOKEN);
    const status = yield* statusOf(event);

    expect(status).toBe(UNAUTHORIZED);
  }),
);

it.live("rejects a signed body that is not a gateway job", () =>
  Effect.gen(function* malformedEvent() {
    const now = yield* DateTime.now;
    const event = yield* signedRequest('{"kind":"withdraw"}', now, env.DISCORD_BOT_TOKEN);
    const status = yield* statusOf(event);

    expect(status).toBe(BAD_REQUEST);
  }),
);

it.live("forgets a server as soon as the bot is removed from it", () =>
  Effect.gen(function* removedGuild() {
    const target = { guildId: "750", channelId: "751" };
    yield* consentedGuild(target);
    yield* putMessages({
      guildId: target.guildId,
      messages: [storedMessage({ id: "752", channelId: target.channelId })],
    });
    const now = yield* DateTime.now;
    const body = yield* encodeJson({ kind: "leave", guildId: target.guildId }).pipe(Effect.orDie);
    const event = yield* signedRequest(body, now, env.DISCORD_BOT_TOKEN);
    const status = yield* statusOf(event);

    expect(status).toBe(PROCESSED);

    const remaining = yield* Effect.all(
      {
        stored: storedCount(target.guildId),
        rows: query((db) =>
          db.select({ id: guild.id }).from(guild).where(eq(guild.id, target.guildId)),
        ),
      },
      { concurrency: 1 },
    );

    expect(remaining).toStrictEqual({ stored: NOTHING_STORED, rows: [] });
  }).pipe(withDatabase),
);
