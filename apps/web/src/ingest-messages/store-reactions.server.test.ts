import { it } from "@effect/vitest";
import { runInDurableObject } from "cloudflare:test";
import { Effect, Option, Schema, DateTime, Layer } from "effect";
import { beforeAll, expect } from "vite-plus/test";

import { createGuildKey } from "#/crypto/index.server.ts";
import type { Database } from "#/db/index.server.ts";
import { query, guild, ingestConsent, databaseLayer } from "#/db/index.server.ts";
import { guildStore } from "#/guild-message/index.server";

import { storeGatewayReactions } from "./store-activity.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.seeded-guild */
type SeededGuild = Readonly<{ id: string; noticeChannelId: string | null }>;

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.seeded-at */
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

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.reacting-guild */
const REACTING_GUILD = "870";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.quiet-guild */
const QUIET_GUILD = "880";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.notice-channel */
const NOTICE_CHANNEL = "820";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.bob */
const BOB = "802";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.channel */
const CHANNEL = "890";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.post */
const POST = "891";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.poll */
const POLL = "892";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.reacted-at */
const REACTED_AT = 1000;
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.later */
const LATER = 2000;
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.not-burst */
const NOT_BURST = 0;
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.answer */
const ANSWER = 1;
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.no-consent */
const NO_CONSENT = Option.getOrNull(Option.none<string>());
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.all-emoji */
const ALL_EMOJI = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.reaction-row */
const ReactionRow = Schema.Struct({
  messageId: Schema.String,
  userId: Schema.String,
  messageAuthorId: Schema.NullOr(Schema.String),
  emoji: Schema.String,
  burst: Schema.Finite,
  reactedAt: Schema.Finite,
});
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.vote-row */
const VoteRow = Schema.Struct({
  messageId: Schema.String,
  userId: Schema.String,
  answerId: Schema.Finite,
});
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.stored */
const Stored = Schema.Struct({
  reactions: Schema.Array(ReactionRow),
  votes: Schema.Array(VoteRow),
});
const decodeStored = Schema.decodeUnknownEffect(Stored);
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.select-reactions */
const SELECT_REACTIONS =
  "SELECT messageId, userId, messageAuthorId, emoji, burst, reactedAt FROM reaction ORDER BY userId, emoji";
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.select-votes */
const SELECT_VOTES = "SELECT messageId, userId, answerId FROM poll_vote ORDER BY userId";

const storedOf = (guildId: string): Effect.Effect<typeof Stored.Type> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(guildId), (_store, state) => ({
      reactions: state.storage.sql.exec(SELECT_REACTIONS).toArray(),
      votes: state.storage.sql.exec(SELECT_VOTES).toArray(),
    })),
  ).pipe(Effect.flatMap(decodeStored), Effect.orDie);

/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.on-post */
const ON_POST = { channelId: CHANNEL, messageId: POST };
/** @hime5 web.test.features.ingest-messages.api.store-reactions-server.on-poll */
const ON_POLL = { channelId: CHANNEL, messageId: POLL };

beforeAll(() =>
  Effect.runPromise(
    Effect.all(
      [
        seedMemberGuild({ id: REACTING_GUILD, noticeChannelId: NOTICE_CHANNEL }),
        seedMemberGuild({ id: QUIET_GUILD, noticeChannelId: NO_CONSENT }),
      ],
      { concurrency: 1 },
    ).pipe(withDatabase),
  ),
);

it.effect("keeps who reacts and votes as reactions come and go", () =>
  Effect.gen(function* reacting() {
    const add = { kind: "add", ...ON_POST, at: REACTED_AT, messageAuthorId: CAROL } as const;
    yield* storeGatewayReactions({
      kind: "reactions",
      guildId: REACTING_GUILD,
      changes: [
        { ...add, userId: ALICE, emoji: "👍", burst: false },
        { ...add, userId: ALICE, emoji: "miku:555", burst: false },
        { ...add, userId: BOB, emoji: "👍", burst: false },
        { kind: "remove", ...ON_POST, at: LATER, userId: BOB, emoji: "👍", burst: false },
        { kind: "clear", ...ON_POST, at: LATER, emoji: "miku:555" },
        { kind: "vote", ...ON_POLL, at: REACTED_AT, userId: ALICE, answerId: ANSWER },
        { kind: "vote", ...ON_POLL, at: REACTED_AT, userId: BOB, answerId: ANSWER },
        { kind: "unvote", ...ON_POLL, at: LATER, userId: BOB, answerId: ANSWER },
      ],
    });
    const stored = yield* storedOf(REACTING_GUILD);

    expect(stored).toStrictEqual({
      reactions: [
        {
          messageId: POST,
          userId: ALICE,
          messageAuthorId: CAROL,
          emoji: "👍",
          burst: NOT_BURST,
          reactedAt: REACTED_AT,
        },
      ],
      votes: [{ messageId: POLL, userId: ALICE, answerId: ANSWER }],
    });
  }).pipe(withDatabase),
);

it.effect("clears every emoji of a message at once", () =>
  Effect.gen(function* clearing() {
    yield* storeGatewayReactions({
      kind: "reactions",
      guildId: REACTING_GUILD,
      changes: [{ kind: "clear", ...ON_POST, at: LATER, emoji: ALL_EMOJI }],
    });
    const { reactions } = yield* storedOf(REACTING_GUILD);

    expect(reactions).toStrictEqual([]);
  }).pipe(withDatabase),
);

it.effect("records no reactions before the admin consents", () =>
  Effect.gen(function* quiet() {
    yield* storeGatewayReactions({
      kind: "reactions",
      guildId: QUIET_GUILD,
      changes: [
        {
          kind: "add",
          ...ON_POST,
          at: REACTED_AT,
          userId: ALICE,
          messageAuthorId: CAROL,
          emoji: "👍",
          burst: false,
        },
      ],
    });
    const stored = yield* storedOf(QUIET_GUILD);

    expect(stored).toStrictEqual({ reactions: [], votes: [] });
  }).pipe(withDatabase),
);
