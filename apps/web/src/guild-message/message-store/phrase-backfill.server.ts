import { DateTime, Effect, Option } from "effect";

import { openGuildKeys, openMessage } from "#/crypto/index.server";
import { wrappedKeyOf } from "#/db/index.server";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { phraseHashes } from "#/guild-message/phrases.server.ts";
import type { ExtractedPhrases, UnphrasedMessage } from "#/guild-message/store-types.ts";

/** @hime5 web.shared.guild-message.api.phrase-backfill-server.backfill-batch */
const BACKFILL_BATCH = 200;

type GuildKeys = Effect.Success<ReturnType<typeof openGuildKeys>>;

/** @hime5 web.shared.guild-message.api.phrase-backfill-server.backfill-target */
export type BackfillTarget = Readonly<{
  guildId: string;
  unphrased: (
    now: number,
    limit: number,
  ) => Effect.Effect<readonly UnphrasedMessage[], never, GuildDatabase>;
  writePhrases: (
    extracted: readonly ExtractedPhrases[],
  ) => Effect.Effect<void, never, GuildDatabase>;
  again: (at: number) => Effect.Effect<void>;
}>;

const extractPhrases = (
  { guildId, keys }: Readonly<{ guildId: string; keys: GuildKeys }>,
  pending: readonly UnphrasedMessage[],
): Effect.Effect<readonly ExtractedPhrases[]> =>
  Effect.forEach(
    pending,
    (message) =>
      openMessage(message.sealed, keys.key, {
        guildId,
        channelId: message.channelId,
        messageId: message.id,
      }).pipe(
        Effect.flatMap((body) =>
          phraseHashes({ searchKey: keys.searchKey, commonKey: keys.commonKey, source: body }),
        ),
        Effect.map((hashes) => ({ message, hashes })),
      ),
    { concurrency: 1 },
  );

export const backfillPhrases = Effect.fn(function* backfillPhrases(target: BackfillTarget) {
  const wrappedKey = yield* wrappedKeyOf(target.guildId);
  if (Option.isNone(wrappedKey)) {
    return;
  }
  const keys = yield* openGuildKeys(wrappedKey.value);
  const now = yield* DateTime.now.pipe(Effect.map(DateTime.toEpochMillis));
  const pending = yield* target.unphrased(now, BACKFILL_BATCH);
  yield* extractPhrases({ guildId: target.guildId, keys }, pending).pipe(
    Effect.flatMap(target.writePhrases),
  );
  yield* Effect.annotateCurrentSpan({ guildId: target.guildId, messages: pending.length });
  if (pending.length === BACKFILL_BATCH) {
    yield* target.again(now);
  }
});
