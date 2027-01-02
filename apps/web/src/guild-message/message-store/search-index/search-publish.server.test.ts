import { it } from "@effect/vitest";
import { runDurableObjectAlarm } from "cloudflare:test";
import { Array, Effect, Option, pipe } from "effect";
import { expect } from "vite-plus/test";

import { guildStore } from "#/guild-message/index.server.ts";
import type { IndexedMessage } from "#/guild-message/index.server.ts";
import { readHead } from "#/guild-message/search-files/index.server.ts";
import { searchMessages } from "#/guild-message/search-messages.server.ts";

/** @hime5 web.test.shared.guild-message.api.search-publish-server.batch */
const BATCH = 500;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.channel */
const CHANNEL = "600";

/** @hime5 web.test.shared.guild-message.api.search-publish-server.one-round */
const ONE_ROUND = 1;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.first-message */
const FIRST_MESSAGE = 1;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.first-at */
const FIRST_AT = 1_790_000_000_000;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.page */
const PAGE = 5;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.word */
const WORD = 7;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.first-page */
const FIRST_PAGE = 0;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.query */
type Query = Readonly<{
  guildId: string;
  tokens: readonly number[];
  offset?: number;
  limit?: number;
  channelIds?: readonly string[];
}>;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.found */
type Found = Readonly<{ total: number; ids: readonly string[] }>;

const find = ({
  guildId,
  tokens,
  offset = FIRST_PAGE,
  limit = PAGE,
  channelIds = [CHANNEL],
}: Query): Effect.Effect<Found> =>
  searchMessages({ guildId, tokens, channelIds, offset, limit }).pipe(
    Effect.map(({ total, entries }) => ({
      total,
      ids: pipe(
        entries,
        Array.map(({ id }) => id),
      ),
    })),
  );

const idOf = (index: number): string => `${FIRST_AT + index}`;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.seed */
type Seed = Readonly<{ index: number; tokens: readonly number[]; channelId?: string }>;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.author */
const AUTHOR = "701";

const messageAt = ({ index, tokens, channelId = CHANNEL }: Seed): IndexedMessage => ({
  row: {
    id: `${FIRST_AT + index}`,
    channelId,
    authorId: AUTHOR,
    sealed: `sealed-${index}`,
    createdAt: FIRST_AT + index,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
  },
  tokens,
  phrases: { status: "pending" },
});

const totalOf = (query: Query): Effect.Effect<number> =>
  find(query).pipe(Effect.map(({ total }) => total));

/** @hime5 web.test.shared.guild-message.api.search-publish-server.other-channel */
const OTHER_CHANNEL = "601";
/** @hime5 web.test.shared.guild-message.api.search-publish-server.other-word */
const OTHER_WORD = 8;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.big-timeout */
const BIG_TIMEOUT = 120_000;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.two-messages */
const TWO_MESSAGES = 2;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.few-pieces */
const FEW_PIECES = 2;

/** @hime5 web.test.shared.guild-message.api.search-publish-server.second-message */
const SECOND_MESSAGE = 2;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.third-message */
const THIRD_MESSAGE = 3;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.oldest */
const OLDEST = 0;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.sealed-rows */
const SEALED_ROWS = 12_500;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.recent-edge */
const RECENT_EDGE = 12_001;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.edge-offset */
const EDGE_OFFSET = 498;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.edge-page */
const EDGE_PAGE = 4;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.edited */
const EDITED = 10;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.removed */
const REMOVED = 20;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.grown-rows */
const GROWN_ROWS = 32_000;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.split-rows */
const SPLIT_ROWS = 43_000;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.lost-rows */
const LOST_ROWS = 2;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.grown-publishes */
const GROWN_PUBLISHES = 3;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.split-publishes */
const SPLIT_PUBLISHES = 2;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.nothing */
const NOTHING = 0;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.archived-edit */
const ARCHIVED_EDIT = 100;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.many-pieces-rows */
const MANY_PIECES_ROWS = 50_000;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.many-publishes */
const MANY_PUBLISHES = 7;
/** @hime5 web.test.shared.guild-message.api.search-publish-server.archived-removal */
const ARCHIVED_REMOVAL = 200;

const write = (guildId: string, messages: readonly IndexedMessage[]): Effect.Effect<void> =>
  Effect.forEach(
    Array.chunksOf(messages, BATCH),
    (batch) => Effect.promise(() => guildStore(guildId).write(batch, "overwrite")),
    { concurrency: 1, discard: true },
  );

/** @hime5 web.test.shared.guild-message.api.search-publish-server.seed-range */
type SeedRange = Readonly<{ guildId: string; from: number; upTo: number }>;

const seedRange = ({ guildId, from, upTo }: SeedRange): Effect.Effect<void> =>
  write(
    guildId,
    pipe(
      Array.range(from, upTo - FIRST_MESSAGE),
      Array.map((index) => messageAt({ index, tokens: [WORD] })),
    ),
  );

const publish = (guildId: string, times = ONE_ROUND): Effect.Effect<void> =>
  Effect.forEach(
    Array.makeBy(times, () => guildId),
    (id) => Effect.promise(() => guildStore(id).publish()),
    { concurrency: 1, discard: true },
  );

const remove = (guildId: string, index: number): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).remove([`${FIRST_AT + index}`]));

it.effect("finds published messages newest first and only in the asked channels", () =>
  Effect.gen(function* small() {
    yield* write("910", [
      messageAt({ index: FIRST_MESSAGE, tokens: [WORD] }),
      messageAt({ index: SECOND_MESSAGE, tokens: [WORD, OTHER_WORD] }),
      messageAt({ index: THIRD_MESSAGE, tokens: [WORD], channelId: OTHER_CHANNEL }),
    ]);
    const beforePublish = yield* find({ guildId: "910", tokens: [WORD] });

    expect(beforePublish).toStrictEqual({ total: 0, ids: [] });

    yield* publish("910");
    const published = yield* Effect.all(
      {
        word: find({ guildId: "910", tokens: [WORD] }),
        bothWords: find({ guildId: "910", tokens: [WORD, OTHER_WORD] }),
        bothChannels: find({
          guildId: "910",
          tokens: [WORD],
          channelIds: [CHANNEL, OTHER_CHANNEL],
        }),
      },
      { concurrency: 1 },
    );

    expect(published).toStrictEqual({
      word: { total: 2, ids: [idOf(SECOND_MESSAGE), idOf(FIRST_MESSAGE)] },
      bothWords: { total: 1, ids: [idOf(SECOND_MESSAGE)] },
      bothChannels: {
        total: 3,
        ids: [idOf(THIRD_MESSAGE), idOf(SECOND_MESSAGE), idOf(FIRST_MESSAGE)],
      },
    });
  }),
);

it.effect("drops edited and removed messages at once and finds new text once published", () =>
  Effect.gen(function* edits() {
    yield* write(
      "920",
      pipe(
        [FIRST_MESSAGE, SECOND_MESSAGE, THIRD_MESSAGE],
        Array.map((index) => messageAt({ index, tokens: [WORD] })),
      ),
    );
    yield* publish("920");
    yield* write("920", [messageAt({ index: SECOND_MESSAGE, tokens: [OTHER_WORD] })]);
    yield* remove("920", THIRD_MESSAGE);
    const beforePublish = yield* find({ guildId: "920", tokens: [WORD] });

    expect(beforePublish).toStrictEqual({ total: 1, ids: [idOf(FIRST_MESSAGE)] });

    yield* publish("920");
    const published = yield* Effect.all(
      {
        word: find({ guildId: "920", tokens: [WORD] }),
        editedText: find({ guildId: "920", tokens: [OTHER_WORD] }),
      },
      { concurrency: 1 },
    );

    expect(published).toStrictEqual({
      word: { total: 1, ids: [idOf(FIRST_MESSAGE)] },
      editedText: { total: 1, ids: [idOf(SECOND_MESSAGE)] },
    });
  }),
);

/** @hime5 web.test.shared.guild-message.api.search-publish-server.seal-history */
const sealHistory = Effect.gen(function* sealed() {
  yield* seedRange({ guildId: "930", from: OLDEST, upTo: SEALED_ROWS });
  yield* publish("930");
  const history = yield* Effect.all(
    {
      total: totalOf({ guildId: "930", tokens: [WORD] }),
      edgePage: find({ guildId: "930", tokens: [WORD], offset: EDGE_OFFSET, limit: EDGE_PAGE }),
    },
    { concurrency: 1 },
  );

  expect(history).toStrictEqual({
    total: SEALED_ROWS,
    edgePage: {
      total: SEALED_ROWS,
      ids: pipe(
        Array.range(RECENT_EDGE - EDGE_PAGE + FIRST_MESSAGE, RECENT_EDGE),
        Array.reverse,
        Array.map((index) => idOf(index)),
      ),
    },
  });
});

/** @hime5 web.test.shared.guild-message.api.search-publish-server.edit-sealed */
const editSealed = Effect.gen(function* edited() {
  yield* write("930", [messageAt({ index: EDITED, tokens: [OTHER_WORD] })]);
  yield* remove("930", REMOVED);
  yield* publish("930");
  const published = yield* Effect.all(
    {
      keptTotal: totalOf({ guildId: "930", tokens: [WORD] }),
      editedText: find({ guildId: "930", tokens: [OTHER_WORD] }),
    },
    { concurrency: 1 },
  );

  expect(published).toStrictEqual({
    keptTotal: SEALED_ROWS - LOST_ROWS,
    editedText: { total: 1, ids: [idOf(EDITED)] },
  });
});

/** @hime5 web.test.shared.guild-message.api.search-publish-server.grow-history */
const growHistory = Effect.gen(function* grown() {
  yield* seedRange({ guildId: "930", from: SEALED_ROWS, upTo: GROWN_ROWS });
  yield* publish("930", GROWN_PUBLISHES);
  const total = GROWN_ROWS - LOST_ROWS;
  const page = yield* find({
    guildId: "930",
    tokens: [WORD],
    offset: total - THIRD_MESSAGE,
    limit: PAGE,
  });

  expect(page).toStrictEqual({
    total,
    ids: [idOf(SECOND_MESSAGE), idOf(FIRST_MESSAGE), idOf(OLDEST)],
  });
});

/** @hime5 web.test.shared.guild-message.api.search-publish-server.split-history */
const splitHistory = Effect.gen(function* split() {
  yield* seedRange({ guildId: "930", from: GROWN_ROWS, upTo: SPLIT_ROWS });
  yield* publish("930", SPLIT_PUBLISHES);
  const newestPage = yield* find({ guildId: "930", tokens: [WORD], limit: TWO_MESSAGES });

  expect(newestPage).toStrictEqual({
    total: SPLIT_ROWS - LOST_ROWS,
    ids: [idOf(SPLIT_ROWS - FIRST_MESSAGE), idOf(SPLIT_ROWS - SECOND_MESSAGE)],
  });
});

/** @hime5 web.test.shared.guild-message.api.search-publish-server.archive-history */
const archiveHistory = Effect.gen(function* archived() {
  const head = yield* readHead("930");

  expect(Option.isSome(Option.fromUndefinedOr(head.archive))).toBe(true);
  expect(
    pipe(
      head.segments,
      Array.filter((entry) => entry.kind === "sealed" && !entry.archived),
    ).length,
  ).toBeLessThanOrEqual(FEW_PIECES);

  yield* write("930", [messageAt({ index: ARCHIVED_EDIT, tokens: [OTHER_WORD] })]);
  yield* remove("930", ARCHIVED_REMOVAL);
  yield* publish("930");
  const total = SPLIT_ROWS - LOST_ROWS - LOST_ROWS;
  const published = yield* Effect.all(
    {
      oldestPage: find({ guildId: "930", tokens: [WORD], offset: total - TWO_MESSAGES }),
      editedText: find({ guildId: "930", tokens: [OTHER_WORD] }),
      otherChannelTotal: totalOf({ guildId: "930", tokens: [WORD], channelIds: [OTHER_CHANNEL] }),
    },
    { concurrency: 1 },
  );

  expect(published).toStrictEqual({
    oldestPage: { total, ids: [idOf(FIRST_MESSAGE), idOf(OLDEST)] },
    editedText: { total: 2, ids: [idOf(ARCHIVED_EDIT), idOf(EDITED)] },
    otherChannelTotal: NOTHING,
  });
});

it.effect(
  "seals large histories into segments and keeps edits and pages consistent",
  () =>
    Effect.all([sealHistory, editSealed, growHistory, splitHistory, archiveHistory], {
      concurrency: 1,
      discard: true,
    }),
  BIG_TIMEOUT,
);

it.effect("removes every search file when the server is cleared", () =>
  Effect.gen(function* cleared() {
    yield* write("940", [messageAt({ index: FIRST_MESSAGE, tokens: [WORD] })]);
    yield* publish("940");
    yield* Effect.promise(() => guildStore("940").clear());
    const afterClear = yield* find({ guildId: "940", tokens: [WORD] });

    expect(afterClear).toStrictEqual({ total: 0, ids: [] });
  }),
);

it.effect("keeps new messages for the next flush when an alarm comes early", () =>
  Effect.gen(function* early() {
    yield* write("950", [messageAt({ index: FIRST_MESSAGE, tokens: [WORD] })]);
    yield* publish("950");
    yield* write("950", [messageAt({ index: SECOND_MESSAGE, tokens: [OTHER_WORD] })]);
    const alarmed = yield* Effect.promise(() => runDurableObjectAlarm(guildStore("950")));

    expect(alarmed).toBe(true);

    const unflushedTotal = yield* totalOf({ guildId: "950", tokens: [OTHER_WORD] });

    expect(unflushedTotal).toBe(NOTHING);

    yield* publish("950");
    const afterPublish = yield* find({ guildId: "950", tokens: [OTHER_WORD] });

    expect(afterPublish).toStrictEqual({ total: 1, ids: [idOf(SECOND_MESSAGE)] });
  }),
);

it.effect(
  "archives every full piece of a large history built at once",
  () =>
    Effect.gen(function* many() {
      yield* seedRange({ guildId: "960", from: OLDEST, upTo: MANY_PIECES_ROWS });
      yield* publish("960", MANY_PUBLISHES);
      const head = yield* readHead("960");

      expect(
        pipe(
          head.segments,
          Array.filter((entry) => entry.kind === "sealed" && !entry.archived),
        ).length,
      ).toBeLessThanOrEqual(FEW_PIECES);

      const piecesTotal = yield* totalOf({ guildId: "960", tokens: [WORD] });

      expect(piecesTotal).toBe(MANY_PIECES_ROWS);
    }),
  BIG_TIMEOUT,
);
