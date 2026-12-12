import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { runDurableObjectAlarm } from "cloudflare:test";
import { Array, DateTime, Effect, Option, pipe, Schema, String as Str } from "effect";

import { DIMENSIONS } from "#/ai";
import { sealMessage } from "#/crypto/index.server";
import type { Database } from "#/db/index.server";
import { guildStore, indexTokens } from "#/guild-message/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";
import { GUILD_A, guildKeys } from "#/guild-message/index.test.support";
import { withDatabase } from "#/test-support/index.test.support";

/** @hime5 web.test.features.search-messages.api.similar-guild-support.ramen-axis */
const RAMEN_AXIS = 0;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.cat-axis */
const CAT_AXIS = 1;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.other-axis */
const OTHER_AXIS = 2;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.shared-axis */
const SHARED_AXIS = 3;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.shared-weight */
const SHARED_WEIGHT = 0.1;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.full-weight */
const FULL_WEIGHT = 1;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.no-weight */
const NO_WEIGHT = 0;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.minute-ms */
const MINUTE_MS = 60_000;
/** @hime5 web.test.features.search-messages.api.similar-guild-support.max-alarms */
const MAX_ALARMS = 30;

/** @hime5 web.test.features.search-messages.api.similar-guild-support.similar-seed */
type SimilarSeed = Readonly<{ id: string; channelId: string; content: string }>;

/** @hime5 web.test.features.search-messages.api.similar-guild-support.embedded-texts */
export const embeddedTexts: string[] = [];

const axisOf = (text: string): number => {
  if (pipe(text, Str.includes("ラーメン")) || pipe(text, Str.includes("麺"))) {
    return RAMEN_AXIS;
  }
  if (pipe(text, Str.includes("猫"))) {
    return CAT_AXIS;
  }
  return OTHER_AXIS;
};

const fakeEmbedding = (text: string): readonly number[] =>
  Array.makeBy(DIMENSIONS, (axis) => {
    if (axis === axisOf(text)) {
      return FULL_WEIGHT;
    }
    if (axis === SHARED_AXIS) {
      return SHARED_WEIGHT;
    }
    return NO_WEIGHT;
  });

const decodeTexts = Schema.decodeUnknownEffect(
  Schema.Struct({ text: Schema.Array(Schema.String) }),
);

export const answerEmbedding = (inputs: unknown): Promise<Record<string, unknown>> =>
  run(
    decodeTexts(inputs).pipe(
      Effect.tap(({ text }) =>
        Effect.sync(() => {
          embeddedTexts.push(...text);
        }),
      ),
      Effect.map(({ text }) => ({
        shape: [text.length, DIMENSIONS],
        data: pipe(
          text,
          Array.map((piece) => fakeEmbedding(piece)),
        ),
      })),
    ),
  );

const indexedOf = ({
  id,
  channelId,
  content,
}: SimilarSeed): Effect.Effect<IndexedMessage, never, Database> =>
  Effect.gen(function* seed() {
    const keys = yield* guildKeys(GUILD_A);
    const now = yield* DateTime.now.pipe(Effect.map(DateTime.toEpochMillis));
    const body = {
      authorName: "someone",
      mentions: [],
      content,
      attachments: [],
      embeds: [],
      stickers: [],
    };
    return {
      row: {
        id,
        channelId,
        authorId: "501",
        sealed: yield* sealMessage(body, keys.key, {
          guildId: GUILD_A,
          channelId,
          messageId: id,
        }),
        createdAt: now - MINUTE_MS,
        editedAt: Option.getOrNull(Option.none<number>()),
        describedWith: Option.getOrNull(Option.none<string>()),
      },
      tokens: yield* indexTokens({ key: keys.searchKey, texts: [content] }),
      phrases: { status: "pending" },
    };
  });

export const writeMessages = (
  seeds: readonly Readonly<{ id: string; channelId: string; content: string }>[],
): Effect.Effect<void> =>
  Effect.forEach(seeds, (seed) => indexedOf(seed), { concurrency: 1 }).pipe(
    Effect.flatMap((messages) =>
      Effect.promise(() => guildStore(GUILD_A).write(messages, "overwrite")),
    ),
    withDatabase,
  );

/** @hime5 web.test.features.search-messages.api.similar-guild-support.run-alarms */
const runAlarms = Effect.promise(() => runDurableObjectAlarm(guildStore(GUILD_A))).pipe(
  Effect.repeat({ while: (ran) => ran, times: MAX_ALARMS }),
);

/** @hime5 web.test.features.search-messages.api.similar-guild-support.drain-alarms */
export const drainAlarms = Effect.promise(() => guildStore(GUILD_A).publish()).pipe(
  Effect.andThen(runAlarms),
  Effect.asVoid,
);
