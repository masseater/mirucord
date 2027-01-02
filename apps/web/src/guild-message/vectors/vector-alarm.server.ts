import { Boolean, Clock, Effect, Match, Option } from "effect";

import { openGuildKey } from "#/crypto/index.server";
import { wrappedKeyOf } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { FLUSH_DELAY_MS, scheduleSearch } from "#/guild-message/search-schedule.server.ts";
import type { Published } from "#/guild-message/search-schedule.server.ts";

import { embedPending } from "./vector-embed.server.ts";
import type { EmbedOutcome } from "./vector-embed.server.ts";
import { publishVectors } from "./vector-publish.server.ts";

/** @hime5 web.shared.guild-message.api.vector-alarm-server.no-delay */
const NO_DELAY = 0;

/** @hime5 web.shared.guild-message.api.vector-alarm-server.followup */
type Followup = Readonly<{ embedded: EmbedOutcome; publishedMore: boolean }>;

const delayOf = ({ embedded, publishedMore }: Followup, now: number): Option.Option<number> =>
  Match.value(embedded).pipe(
    Match.discriminatorsExhaustive("status")({
      more: () => Option.some(NO_DELAY),
      waiting: ({ until }) =>
        Option.some(Math.max(NO_DELAY, until - now)).pipe(
          Option.map((delay) =>
            Boolean.match(publishedMore, { onTrue: () => NO_DELAY, onFalse: () => delay }),
          ),
        ),
      done: () => Option.some(NO_DELAY).pipe(Option.filter(() => publishedMore)),
    }),
  );

const retryLater = (cause: unknown): Effect.Effect<EmbedOutcome> =>
  Effect.logWarning("Embedding failed; retrying later").pipe(
    Effect.annotateLogs({ cause: String(cause) }),
    Effect.andThen(Clock.currentTimeMillis),
    Effect.map((now) => ({ status: "waiting", until: now + FLUSH_DELAY_MS })),
  );

const vectorsWithKey = (
  published: Published,
  key: CryptoKey,
): Effect.Effect<void, never, GuildDatabase> => {
  const keys = { guildId: published.guildId, key };
  return embedPending({ keys }).pipe(
    Effect.catchTag("EmbeddingError", ({ cause }) => retryLater(cause)),
    Effect.zipWith(
      Effect.suspend(() => publishVectors({ bucket: published.bucket, keys })),
      (embedded, { status }) => ({ embedded, publishedMore: status === "more" }),
    ),
    Effect.flatMap((followup) =>
      Clock.currentTimeMillis.pipe(
        Effect.flatMap((now) =>
          Option.match(delayOf(followup, now), {
            onNone: () => Effect.void,
            onSome: (delay) => scheduleSearch({ ...published, delay }),
          }),
        ),
      ),
    ),
  );
};

export const publishGuildVectors = (
  published: Published,
): Effect.Effect<void, never, Database | GuildDatabase> =>
  wrappedKeyOf(published.guildId).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.void,
        onSome: (wrappedKey) =>
          openGuildKey(wrappedKey).pipe(Effect.flatMap((key) => vectorsWithKey(published, key))),
      }),
    ),
    Effect.withSpan("vectors.alarm", { attributes: { guildId: published.guildId } }),
  );
