import { it } from "@effect/vitest";
import { runInDurableObject } from "cloudflare:test";
import { Effect, Option, Schema, DateTime, Layer } from "effect";
import { beforeAll, expect } from "vite-plus/test";

import { createGuildKey } from "#/crypto/index.server.ts";
import type { Database } from "#/db/index.server.ts";
import { query, guild, ingestConsent, databaseLayer } from "#/db/index.server.ts";
import { guildStore } from "#/guild-message/index.server";

import { storeGatewayVoice, storeVoiceSnapshot } from "./store-activity.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.store-activity-server.seeded-guild */
type SeededGuild = Readonly<{ id: string; noticeChannelId: string | null }>;

/** @hime5 web.test.features.ingest-messages.api.store-activity-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.store-activity-server.seeded-at */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

const seedMemberGuild = ({
  id,
  noticeChannelId,
}: SeededGuild): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seed() {
    const wrappedKey = yield* createGuildKey;
    yield* query((db) =>
      db.insert(guild).values({ id, name: id, ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
    );
    if (noticeChannelId !== null) {
      yield* query((db) =>
        db
          .insert(ingestConsent)
          .values({ guildId: id, grantedBy: OWNER, grantedAt: SEEDED_AT, noticeChannelId }),
      );
    }
  });

/** @hime5 web.test.features.ingest-messages.api.store-activity-server.moving-guild */
const MOVING_GUILD = "830";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.snapshot-guild */
const SNAPSHOT_GUILD = "840";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.quiet-guild */
const QUIET_GUILD = "850";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.notice-channel */
const NOTICE_CHANNEL = "820";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.bob */
const BOB = "802";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.lounge */
const LOUNGE = "860";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.games */
const GAMES = "861";
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.joined-at */
const JOINED_AT = 1000;
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.moved-at */
const MOVED_AT = 2000;
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.left-at */
const LEFT_AT = 3000;
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.snapshot-at */
const SNAPSHOT_AT = 5000;
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.left */
const LEFT = Option.getOrNull(Option.none<string>());
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.no-consent */
const NO_CONSENT = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.ingest-messages.api.store-activity-server.session-row */
const SessionRow = Schema.Struct({
  userId: Schema.String,
  channelId: Schema.String,
  joinedAt: Schema.Finite,
  joinPrecision: Schema.String,
  leftAt: Schema.NullOr(Schema.Finite),
  leavePrecision: Schema.NullOr(Schema.String),
});
const decodeRows = Schema.decodeUnknownEffect(Schema.Array(SessionRow));
/** @hime5 web.test.features.ingest-messages.api.store-activity-server.select-sessions */
const SELECT_SESSIONS =
  "SELECT userId, channelId, joinedAt, joinPrecision, leftAt, leavePrecision FROM voice_session ORDER BY id";

const storedSessions = (guildId: string): Effect.Effect<readonly (typeof SessionRow.Type)[]> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(guildId), (_store, state) =>
      state.storage.sql.exec(SELECT_SESSIONS).toArray(),
    ),
  ).pipe(Effect.flatMap(decodeRows), Effect.orDie);

beforeAll(() =>
  Effect.runPromise(
    Effect.all(
      [
        seedMemberGuild({ id: MOVING_GUILD, noticeChannelId: NOTICE_CHANNEL }),
        seedMemberGuild({ id: SNAPSHOT_GUILD, noticeChannelId: NOTICE_CHANNEL }),
        seedMemberGuild({ id: QUIET_GUILD, noticeChannelId: NO_CONSENT }),
      ],
      { concurrency: 1 },
    ).pipe(withDatabase),
  ),
);

it.effect("records a stay per channel as people join, move and leave", () =>
  Effect.gen(function* moving() {
    yield* storeGatewayVoice({
      kind: "voice",
      guildId: MOVING_GUILD,
      changes: [
        { userId: ALICE, channelId: LOUNGE, at: JOINED_AT },
        { userId: ALICE, channelId: LOUNGE, at: JOINED_AT },
        { userId: ALICE, channelId: GAMES, at: MOVED_AT },
        { userId: ALICE, channelId: LEFT, at: LEFT_AT },
      ],
    });
    const sessions = yield* storedSessions(MOVING_GUILD);

    expect(sessions).toStrictEqual([
      {
        userId: ALICE,
        channelId: LOUNGE,
        joinedAt: JOINED_AT,
        joinPrecision: "exact",
        leftAt: MOVED_AT,
        leavePrecision: "exact",
      },
      {
        userId: ALICE,
        channelId: GAMES,
        joinedAt: MOVED_AT,
        joinPrecision: "exact",
        leftAt: LEFT_AT,
        leavePrecision: "exact",
      },
    ]);
  }).pipe(withDatabase),
);

it.effect("reconciles open stays with who is in voice after reconnecting", () =>
  Effect.gen(function* snapshot() {
    yield* storeGatewayVoice({
      kind: "voice",
      guildId: SNAPSHOT_GUILD,
      changes: [
        { userId: ALICE, channelId: LOUNGE, at: JOINED_AT },
        { userId: BOB, channelId: LOUNGE, at: JOINED_AT },
      ],
    });
    yield* storeVoiceSnapshot({
      kind: "voiceSnapshot",
      guildId: SNAPSHOT_GUILD,
      at: SNAPSHOT_AT,
      present: [
        { userId: ALICE, channelId: LOUNGE },
        { userId: CAROL, channelId: GAMES },
      ],
    });
    const sessions = yield* storedSessions(SNAPSHOT_GUILD);

    expect(sessions).toStrictEqual([
      {
        userId: ALICE,
        channelId: LOUNGE,
        joinedAt: JOINED_AT,
        joinPrecision: "exact",
        leftAt: LEFT,
        leavePrecision: LEFT,
      },
      {
        userId: BOB,
        channelId: LOUNGE,
        joinedAt: JOINED_AT,
        joinPrecision: "exact",
        leftAt: SNAPSHOT_AT,
        leavePrecision: "noLaterThan",
      },
      {
        userId: CAROL,
        channelId: GAMES,
        joinedAt: SNAPSHOT_AT,
        joinPrecision: "noLaterThan",
        leftAt: LEFT,
        leavePrecision: LEFT,
      },
    ]);
  }).pipe(withDatabase),
);

it.effect("records nothing before the admin consents", () =>
  Effect.gen(function* quiet() {
    yield* storeGatewayVoice({
      kind: "voice",
      guildId: QUIET_GUILD,
      changes: [{ userId: ALICE, channelId: LOUNGE, at: JOINED_AT }],
    });
    const sessions = yield* storedSessions(QUIET_GUILD);

    expect(sessions).toStrictEqual([]);
  }).pipe(withDatabase),
);
