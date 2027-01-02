import { it, afterAll, afterEach, beforeAll, expect } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { ChannelType } from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey, openGuildKeys, openMessage } from "#/crypto/index.server";
import type { MessageBody } from "#/crypto/index.server";
import { atomic, channel, query, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { ingestChannel } from "./ingest-channel.server.ts";

const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.guild-channel */
type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.newest */
const NEWEST = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.read-limit */
const READ_LIMIT = 200;

const sealedIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).read(channelId, { before: NEWEST, limit: READ_LIMIT }),
  ).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ sealed }) => sealed),
      ),
    ),
  );

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.unbounded */
const UNBOUNDED = Option.getOrNull(Option.none<number>());

const storedIdsIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).idsBetween(channelId, { from: UNBOUNDED, upTo: UNBOUNDED }),
  );

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.seeded-at */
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

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.text-channel */
const TEXT_CHANNEL = ChannelType.GuildText;

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.default-message */
const DEFAULT_MESSAGE = 0;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.described-with */
const DESCRIBED_WITH = "test-model";

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.guild */
const GUILD = "700";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.stored-channel */
const STORED_CHANNEL = "710";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.stored */
const STORED = "711";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.phraseful */
const PHRASEFUL = "712";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.many-phrases */
const MANY_PHRASES = 60;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.batch-size */
const BATCH_SIZE = 30;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.batch-first */
const BATCH_FIRST = 8000;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.duplicated */
const DUPLICATED = 1;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.undescribed-channel */
const UNDESCRIBED_CHANNEL = "740";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.undescribed */
const UNDESCRIBED = "741";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.forward-channel */
const FORWARD_CHANNEL = "750";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.forward */
const FORWARD = "751";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.forwarded-text */
const FORWARDED_TEXT = "麺のことを綿と呼んでいる";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.rich-channel */
const RICH_CHANNEL = "760";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.rich */
const RICH = "761";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.reply-channel */
const REPLY_CHANNEL = "770";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.reply */
const REPLY = "771";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.replied */
const REPLIED = "769";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.reply-message */
const REPLY_MESSAGE = 19;
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.mentioned */
const MENTIONED = "902";
/** @hime5 web.test.features.ingest-messages.api.store-messages-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

const discordMessage = (id: string): unknown => ({
  id,
  type: DEFAULT_MESSAGE,
  content: `message ${id}`,
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  attachments: [],
});

const forwardMessage = (id: string): unknown => ({
  id,
  type: DEFAULT_MESSAGE,
  content: "",
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  attachments: [],
  message_snapshots: [{ message: { content: FORWARDED_TEXT, attachments: [] } }],
});

const richMessage = (id: string): unknown => ({
  id,
  type: DEFAULT_MESSAGE,
  content: "",
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  attachments: [],
  embeds: [{ title: "埋め込みの題", fields: [{ name: "項目", value: "値" }] }],
  sticker_items: [{ id: "1", name: "おじぎ", format_type: 1 }],
  poll: {
    question: { text: "どれにする" },
    answers: [{ answer_id: 1, poll_media: { text: "ラーメン" } }],
  },
});

const replyMessage = (id: string): unknown => ({
  id,
  type: REPLY_MESSAGE,
  content: `<@${MENTIONED}> 明日の通話どう？`,
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  mentions: [{ id: MENTIONED, username: "friend", global_name: "ともだち" }],
  message_reference: { type: 0, message_id: REPLIED, channel_id: REPLY_CHANNEL },
  attachments: [],
});

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.network */
const network = setupNetwork();

const answerWith = (id: string, message = discordMessage): void => {
  network.use(
    http.get("https://discord.com/api/v10/channels/:channelId/messages", () =>
      HttpResponse.json([message(id)]),
    ),
  );
};

const bodyIn: (channelId: string, messageId: string) => Effect.Effect<MessageBody> = Effect.fn(
  function* opened(channelId: string, messageId: string) {
    const rows = yield* query((db) =>
      db.select({ wrappedKey: guild.wrappedKey }).from(guild).where(eq(guild.id, GUILD)),
    );
    const { wrappedKey } = yield* Effect.fromOption(Array.head(rows)).pipe(Effect.orDie);
    const { key } = yield* openGuildKeys(wrappedKey);
    const [sealed = ""] = yield* sealedIn({ guildId: GUILD, channelId });
    return yield* openMessage(sealed, key, { guildId: GUILD, channelId, messageId });
  },
  withDatabase,
);

/** @hime5 web.test.features.ingest-messages.api.store-messages-server.seed-messages */
const seedMessages = Effect.gen(function* seed() {
  const wrappedKey = yield* createGuildKey;
  const channelRows = pipe(
    [STORED_CHANNEL, UNDESCRIBED_CHANNEL, FORWARD_CHANNEL, RICH_CHANNEL, REPLY_CHANNEL],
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
      noticeChannelId: STORED_CHANNEL,
    }),
  ]);
  const messages = [
    storedMessage({ id: STORED, channelId: STORED_CHANNEL, describedWith: DESCRIBED_WITH }),
    storedMessage({ id: UNDESCRIBED, channelId: UNDESCRIBED_CHANNEL }),
    storedMessage({ id: FORWARD, channelId: FORWARD_CHANNEL, describedWith: DESCRIBED_WITH }),
  ];
  yield* putMessages({ guildId: GUILD, messages });
});

beforeAll(() => {
  network.enable();
  return Effect.runPromise(seedMessages.pipe(withDatabase));
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("leaves a stored message alone when Discord reports no change", () =>
  Effect.gen(function* storedPage() {
    const before = yield* sealedIn({ guildId: GUILD, channelId: STORED_CHANNEL });
    answerWith(STORED);
    yield* ingestChannel({ guildId: GUILD, channelId: STORED_CHANNEL });
    const after = yield* sealedIn({ guildId: GUILD, channelId: STORED_CHANNEL });

    expect(after).toStrictEqual(before);
  }).pipe(withDatabase),
);

it.effect("rewrites a stored message that was not described with the current model", () =>
  Effect.gen(function* undescribedPage() {
    const before = yield* sealedIn({ guildId: GUILD, channelId: UNDESCRIBED_CHANNEL });
    answerWith(UNDESCRIBED);
    yield* ingestChannel({ guildId: GUILD, channelId: UNDESCRIBED_CHANNEL });
    const after = yield* sealedIn({ guildId: GUILD, channelId: UNDESCRIBED_CHANNEL });

    expect(after).not.toStrictEqual(before);
  }).pipe(withDatabase),
);

it.effect("stores the text of a forwarded message stored before forwards were read", () =>
  Effect.gen(function* forwardedPage() {
    answerWith(FORWARD, forwardMessage);
    yield* ingestChannel({ guildId: GUILD, channelId: FORWARD_CHANNEL });

    expect((yield* bodyIn(FORWARD_CHANNEL, FORWARD)).content).toBe(FORWARDED_TEXT);
  }).pipe(withDatabase),
);

it.effect("stores embeds, sticker names and the poll of a message", () =>
  Effect.gen(function* richPage() {
    answerWith(RICH, richMessage);
    yield* ingestChannel({ guildId: GUILD, channelId: RICH_CHANNEL });
    const { embeds, stickers, poll } = yield* bodyIn(RICH_CHANNEL, RICH);

    expect({ embeds, stickers, poll }).toStrictEqual({
      embeds: [{ title: "埋め込みの題", fields: [{ name: "項目", value: "値" }] }],
      stickers: ["おじぎ"],
      poll: { question: "どれにする", answers: ["ラーメン"] },
    });
  }).pipe(withDatabase),
);

it.effect("stores the users a message mentions and the message it replies to", () =>
  Effect.gen(function* replyPage() {
    answerWith(REPLY, replyMessage);
    yield* ingestChannel({ guildId: GUILD, channelId: REPLY_CHANNEL });
    const { mentions, replyTo } = yield* bodyIn(REPLY_CHANNEL, REPLY);

    expect({ mentions, replyTo }).toStrictEqual({
      mentions: [{ id: MENTIONED, name: "ともだち" }],
      replyTo: REPLIED,
    });
  }).pipe(withDatabase),
);

it.effect("stores a message that carries more phrases than one insert can bind", () =>
  Effect.gen(function* manyPhrases() {
    const hashes = pipe(
      Array.makeBy(MANY_PHRASES, (index) => index),
      Array.map((index) => ({ phrase: `phrase-${index}`, common: `common-${index}` })),
    );
    yield* putMessages({
      guildId: GUILD,
      messages: [
        {
          ...storedMessage({ id: PHRASEFUL, channelId: STORED_CHANNEL }),
          phrases: { status: "extracted", hashes },
        },
      ],
    });
    const stored = yield* storedIdsIn({ guildId: GUILD, channelId: STORED_CHANNEL });

    expect(stored).toContain(PHRASEFUL);
  }),
);

it.effect("stores a batch of new messages, one of them listed twice, beside a stored one", () =>
  Effect.gen(function* batch() {
    const ids = pipe(
      Array.makeBy(BATCH_SIZE, (index) => String(BATCH_FIRST + index)),
      Array.map((id) => storedMessage({ id, channelId: STORED_CHANNEL })),
    );
    const twice = pipe(ids, Array.take(DUPLICATED));
    yield* putMessages({
      guildId: GUILD,
      messages: [...ids, ...twice, storedMessage({ id: STORED, channelId: STORED_CHANNEL })],
    });
    const stored = yield* storedIdsIn({ guildId: GUILD, channelId: STORED_CHANNEL });
    const batched = pipe(
      stored,
      Array.filter((id) => Number(id) >= BATCH_FIRST),
    );

    expect(batched).toHaveLength(BATCH_SIZE);
  }),
);
