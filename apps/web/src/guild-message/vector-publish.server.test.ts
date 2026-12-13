import { it, beforeAll, expect, vi } from "@effect/vitest";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { ChannelType, PermissionFlagsBits, OverwriteType } from "discord-api-types/v10";
import { Array, Effect, Option, pipe, Schema, DateTime, Record } from "effect";

import { DIMENSIONS, encodeVector, quantize } from "#/ai/index.ts";
import { sealBytes, createGuildKey, openGuildKeys, sealMessage } from "#/crypto/index.server.ts";
import { channel, query, guild, role, ingestConsent, databaseLayer } from "#/db/index.server.ts";
import type { Database } from "#/db/index.server.ts";

import { guildStore, indexTokens } from "./index.server.ts";
import type { IndexedMessage } from "./index.server.ts";
import { vectorContext } from "./vector-embed.server.ts";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.guild-d */
const GUILD_D = "400";

type Overwrite = (typeof channel.$inferInsert)["permissionOverwrites"][number];

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.scenario-channel */
type ScenarioChannel = Readonly<{
  id: string;
  type: ChannelType;
  parentId: Option.Option<string>;
  overwrites: readonly Overwrite[];
}>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.scenario-message */
type ScenarioMessage = Readonly<{ id: string; channelId: string }>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consent: (typeof ingestConsent.$inferInsert)["state"] | "notConsented";
  roles: Readonly<Record<string, string>>;
  channels: readonly ScenarioChannel[];
  messages: readonly ScenarioMessage[];
}>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.guild-a */
const GUILD_A = "100";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.read */
const READ = (PermissionFlagsBits.ViewChannel + PermissionFlagsBits.ReadMessageHistory).toString();

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.member-role */
const MEMBER_ROLE = "150";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.nothing */
const NOTHING = "0";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.staff-role */
const STAFF_ROLE = "160";

const topLevel = (
  id: string,
  type: ChannelType,
  overwrites: readonly Overwrite[],
): ScenarioChannel => ({
  id,
  type,
  parentId: Option.none<string>(),
  overwrites,
});

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-open */
const A_OPEN = "110";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-staff */
const A_STAFF = "120";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.view */
const VIEW = PermissionFlagsBits.ViewChannel.toString();

const STAFF_ONLY: readonly Overwrite[] = [
  { id: GUILD_A, type: OverwriteType.Role, allow: NOTHING, deny: VIEW },
  { id: STAFF_ROLE, type: OverwriteType.Role, allow: VIEW, deny: NOTHING },
];

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-category */
const A_CATEGORY = "130";

const thread = (id: string, type: ChannelType, parentId: string): ScenarioChannel => ({
  id,
  type,
  parentId: Option.some(parentId),
  overwrites: [],
});

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-staff-thread */
const A_STAFF_THREAD = "121";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-private-thread */
const A_PRIVATE_THREAD = "111";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.a-open-message */
const A_OPEN_MESSAGE = "1100";

const openGuild = ({
  id,
  consent,
  channelId,
  messageId,
}: Readonly<{
  id: string;
  consent: ScenarioGuild["consent"];
  channelId: string;
  messageId: string;
}>): ScenarioGuild => ({
  id,
  consent,
  roles: { [id]: READ },
  channels: [topLevel(channelId, ChannelType.GuildText, [])],
  messages: [{ id: messageId, channelId }],
});

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.guild-b */
const GUILD_B = "200";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.b-open */
const B_OPEN = "210";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.guild-c */
const GUILD_C = "300";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.c-open */
const C_OPEN = "310";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.d-open */
const D_OPEN = "410";

const GUILDS: readonly ScenarioGuild[] = [
  {
    id: GUILD_A,
    consent: "granted",
    roles: { [GUILD_A]: READ, [MEMBER_ROLE]: NOTHING, [STAFF_ROLE]: NOTHING },
    channels: [
      topLevel(A_OPEN, ChannelType.GuildText, []),
      topLevel(A_STAFF, ChannelType.GuildText, STAFF_ONLY),
      topLevel(A_CATEGORY, ChannelType.GuildCategory, []),
      thread(A_STAFF_THREAD, ChannelType.PublicThread, A_STAFF),
      thread(A_PRIVATE_THREAD, ChannelType.PrivateThread, A_OPEN),
    ],
    messages: [
      { id: A_OPEN_MESSAGE, channelId: A_OPEN },
      { id: "1200", channelId: A_STAFF },
      { id: "1210", channelId: A_STAFF_THREAD },
      { id: "1110", channelId: A_PRIVATE_THREAD },
    ],
  },
  openGuild({ id: GUILD_B, consent: "notConsented", channelId: B_OPEN, messageId: "2100" }),
  openGuild({ id: GUILD_C, consent: "granted", channelId: C_OPEN, messageId: "3100" }),
  openGuild({ id: GUILD_D, consent: "withdrawing", channelId: D_OPEN, messageId: "4100" }),
];

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.owner */
const OWNER = "901";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.seeded-at */
const SEEDED_AT = DateTime.toDate(SEEDED);

const ingestedProgress = (
  seed: ScenarioGuild,
  { id: channelId, type }: ScenarioChannel,
): Partial<typeof channel.$inferInsert> => {
  if (seed.consent === "notConsented" || type === ChannelType.GuildCategory) {
    return {};
  }
  const newest = Array.findFirst(seed.messages, (stored) => stored.channelId === channelId);
  return {
    newestMessageId: newest.pipe(
      Option.map(({ id }) => id),
      Option.getOrNull,
    ),
    backfill: "done",
  };
};

const seedConsent = ({
  id,
  consent,
  channels,
}: ScenarioGuild): Effect.Effect<void, never, Database> => {
  if (consent === "notConsented") {
    return Effect.void;
  }
  return query((db) =>
    db.insert(ingestConsent).values({
      guildId: id,
      state: consent,
      grantedBy: OWNER,
      grantedAt: SEEDED_AT,
      noticeChannelId: Array.head(channels).pipe(
        Option.map((first) => first.id),
        Option.getOrElse(() => id),
      ),
    }),
  ).pipe(Effect.asVoid);
};

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.same-words */
const SAME_WORDS = "来週のオフ会の集合場所";

const sealedRows = (
  seed: ScenarioGuild,
  { key, searchKey }: Readonly<{ key: CryptoKey; searchKey: CryptoKey }>,
): Effect.Effect<readonly IndexedMessage[]> =>
  Effect.forEach(
    seed.messages,
    ({ id, channelId }) =>
      Effect.all(
        {
          sealed: sealMessage(
            {
              authorName: "someone",
              mentions: [],
              content: SAME_WORDS,
              attachments: [],
              embeds: [],
              stickers: [],
            },
            key,
            {
              guildId: seed.id,
              channelId,
              messageId: id,
            },
          ),
          tokens: indexTokens({ key: searchKey, texts: [SAME_WORDS] }),
        },
        { concurrency: 1 },
      ).pipe(
        Effect.map(({ sealed, tokens }) => ({
          row: {
            id,
            channelId,
            authorId: OWNER,
            sealed,
            createdAt: DateTime.toEpochMillis(SEEDED),
            editedAt: Option.getOrNull(Option.none<number>()),
            describedWith: Option.getOrNull(Option.none<string>()),
          },
          tokens,
          phrases: { status: "pending" },
        })),
      ),
    { concurrency: 1 },
  );

const seedGuild = (seed: ScenarioGuild): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seedRows() {
    const wrappedKey = yield* createGuildKey;
    yield* query((db) =>
      db.insert(guild).values({
        id: seed.id,
        name: `guild ${seed.id}`,
        ownerId: OWNER,
        wrappedKey,
        joinedAt: SEEDED_AT,
      }),
    );
    yield* query((db) =>
      db.insert(role).values(
        pipe(
          Record.toEntries(seed.roles),
          Array.map(([id, permissions]) => ({
            id,
            guildId: seed.id,
            permissions,
          })),
        ),
      ),
    );
    yield* query((db) =>
      db.insert(channel).values(
        pipe(
          seed.channels,
          Array.map((seedChannel) => ({
            id: seedChannel.id,
            guildId: seed.id,
            name: `channel ${seedChannel.id}`,
            type: seedChannel.type,
            parentId: Option.getOrNull(seedChannel.parentId),
            permissionOverwrites: seedChannel.overwrites,
            ...ingestedProgress(seed, seedChannel),
          })),
        ),
      ),
    );
    yield* seedConsent(seed);
    const keys = yield* openGuildKeys(wrappedKey);
    const rows = yield* sealedRows(seed, keys);
    yield* Effect.promise(() => guildStore(seed.id).write(rows, "overwrite"));
    yield* Effect.promise(() => guildStore(seed.id).publish());
  });

const seedScenario = (): Promise<void> =>
  Effect.runPromise(
    Effect.forEach(GUILDS, seedGuild, { concurrency: 1, discard: true }).pipe(
      Effect.provide(databaseLayer),
    ),
  );

const guildKeys = (
  guildId: string,
): Effect.Effect<Effect.Success<ReturnType<typeof openGuildKeys>>, never, Database> =>
  query((db) => db.select({ id: guild.id, wrappedKey: guild.wrappedKey }).from(guild)).pipe(
    Effect.map((rows) => Option.getOrThrow(Array.findFirst(rows, ({ id }) => id === guildId))),
    Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.channel */
const CHANNEL = "600";

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.seed */
type Seed = Readonly<{ index: number; tokens: readonly number[]; channelId?: string }>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.first-at */
const FIRST_AT = 1_790_000_000_000;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.author */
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

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.word */
const WORD = 7;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.batch */
const BATCH = 500;

const decodeTexts = Schema.decodeUnknownEffect(
  Schema.Struct({ text: Schema.Array(Schema.String) }),
);

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.topics */
const TOPICS = 64;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.full */
const FULL = 1;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.noise */
const NOISE = 0.01;

const topicVector = (index: number): readonly number[] =>
  Array.makeBy(DIMENSIONS, (dimension) => {
    if (dimension === index % TOPICS) {
      return FULL;
    }
    return ((dimension * index) % TOPICS) * NOISE;
  });

const answerEmbedding = (inputs: unknown): Promise<Record<string, unknown>> =>
  Effect.runPromise(
    decodeTexts(inputs).pipe(
      Effect.map(({ text }) => ({
        shape: [text.length, DIMENSIONS],
        data: Array.makeBy(text.length, topicVector),
      })),
    ),
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.progress */
type Progress = Readonly<{
  next: Option.Option<number>;
  sealedClusters: Option.Option<number>;
  sealed: number;
}>;

const nextsOf = (steps: readonly Progress[]): readonly number[] =>
  pipe(
    steps,
    Array.flatMap(({ next }) => Option.toArray(next)),
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.sealed-row */
type SealedRow = Readonly<{ clusters: number | null; sealed: number }>;

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.no-rows */
const NO_ROWS = 0;

const progressIn = (storage: DurableObjectStorage): Progress => {
  const build = Array.head(
    storage.sql.exec<{ next: number }>("SELECT next FROM vector_build").toArray(),
  );
  const sealed = Array.head(
    storage.sql
      .exec<SealedRow>(
        "SELECT vectorClusters AS clusters, json_array_length(ids) AS sealed FROM search_segment WHERE kind = 'sealed'",
      )
      .toArray(),
  );
  return {
    next: pipe(
      build,
      Option.map(({ next }) => next),
    ),
    sealedClusters: pipe(
      sealed,
      Option.flatMap(({ clusters }) => Option.fromNullOr(clusters)),
    ),
    sealed: Option.match(sealed, { onNone: () => NO_ROWS, onSome: ({ sealed: rows }) => rows }),
  };
};

const progressOf = (guildId: string): Effect.Effect<Progress> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(guildId), (_store, state) => progressIn(state.storage)),
  );

const writeRows = (guildId: string, rows: number): Effect.Effect<void> =>
  Effect.forEach(
    Array.chunksOf(
      Array.makeBy(rows, (index) => messageAt({ index, tokens: [WORD] })),
      BATCH,
    ),
    (batch) => Effect.promise(() => guildStore(guildId).write(batch, "overwrite")),
    { concurrency: 1, discard: true },
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.sealed-vector */
type SealedVector = Readonly<{ id: string; vector: Uint8Array }>;

const idsOf = (rows: number): readonly string[] =>
  Array.makeBy(rows, (index) => messageAt({ index, tokens: [WORD] }).row.id);

const sealedVector =
  (guildId: string, key: CryptoKey) =>
  (id: string, index: number): Effect.Effect<SealedVector> =>
    sealBytes({
      bytes: encodeVector(pipe(index, topicVector, quantize)),
      key,
      context: vectorContext({ guildId, messageId: id }),
    }).pipe(Effect.map((vector) => ({ id, vector })));

const sealedVectors = (guildId: string, rows: number): Effect.Effect<readonly SealedVector[]> =>
  Effect.promise(() =>
    Effect.runPromise(guildKeys(guildId).pipe(Effect.provide(databaseLayer))),
  ).pipe(
    Effect.flatMap(({ key }) =>
      Effect.forEach(idsOf(rows), sealedVector(guildId, key), { concurrency: 1 }),
    ),
  );

const storeVectors = (guildId: string, vectors: readonly SealedVector[]): Effect.Effect<void> =>
  DateTime.now.pipe(
    Effect.map(DateTime.toEpochMillis),
    Effect.flatMap((now) =>
      Effect.promise(() =>
        runInDurableObject(guildStore(guildId), (_store, state) => {
          for (const { id, vector } of vectors) {
            state.storage.sql.exec(
              "UPDATE message SET vector = ?, vectorAt = ? WHERE id = ?",
              vector,
              now,
              id,
            );
          }
        }),
      ),
    ),
  );

const seedEmbeddedSegment = (guildId: string, rows: number): Effect.Effect<void> =>
  writeRows(guildId, rows).pipe(
    Effect.andThen(Effect.promise(() => guildStore(guildId).publish())),
    Effect.andThen(sealedVectors(guildId, rows)),
    Effect.flatMap((vectors) => storeVectors(guildId, vectors)),
  );

/** @hime5 web.test.shared.guild-message.api.vector-publish-server.rows */
const ROWS = 12_500;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.assign-batch */
const ASSIGN_BATCH = 2048;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.max-alarms */
const MAX_ALARMS = 40;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.timeout */
const TIMEOUT = 300_000;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.started */
const STARTED = 0;
/** @hime5 web.test.shared.guild-message.api.vector-publish-server.following */
const FOLLOWING = 1;

const alarmSteps = (steps: readonly Progress[]): Effect.Effect<readonly Progress[]> =>
  Effect.promise(() => runDurableObjectAlarm(guildStore(GUILD_D))).pipe(
    Effect.flatMap((ran) => {
      if (!ran || steps.length >= MAX_ALARMS) {
        return Effect.succeed(steps);
      }
      return progressOf(GUILD_D).pipe(Effect.flatMap((step) => alarmSteps([...steps, step])));
    }),
  );

beforeAll(() => {
  vi.spyOn(env.AI, "run").mockImplementation((_model, inputs) => answerEmbedding(inputs));
  return seedScenario();
});

it.effect(
  "builds the clusters of a large segment over several alarms, each assigning at most one batch",
  () =>
    Effect.gen(function* staged() {
      yield* seedEmbeddedSegment(GUILD_D, ROWS);
      const steps = yield* alarmSteps([]);
      const nexts = nextsOf(steps);
      const last = Option.getOrThrow(Array.last(steps));
      const expectedClusters = Math.round(Math.sqrt(last.sealed));
      const jumps = pipe(
        Array.zip(nexts, Array.drop(nexts, FOLLOWING)),
        Array.map(([before, after]) => after - before),
      );

      expect(Array.head(nexts)).toStrictEqual(Option.some(STARTED));
      expect(
        pipe(
          jumps,
          Array.filter((jump) => jump > ASSIGN_BATCH),
        ),
      ).toStrictEqual([]);
      expect(Option.isNone(last.next)).toBe(true);

      expect(last.sealedClusters).toStrictEqual(Option.some(expectedClusters));
    }),
  TIMEOUT,
);
