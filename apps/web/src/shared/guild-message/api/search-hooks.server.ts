import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Clock, Effect, Option, Semaphore } from "effect";

import {
  forgetRows,
  publishGuild,
  scheduleSearch,
} from "#/shared/guild-message/api/search-alarm.server";
import type { Alarms } from "#/shared/guild-message/api/search-alarm.server";
import { deletePrefix } from "#/shared/guild-message/api/search-files.server";
import { writeSearchHead } from "#/shared/guild-message/api/search-head.server";
import type { Flush } from "#/shared/guild-message/api/search-recent.server";
import type { TrackedRow } from "#/shared/guild-message/api/store-types";
import { publishGuildVectors } from "#/shared/guild-message/api/vector-alarm.server";
import { FLUSH_DELAY_MS } from "#/shared/guild-message/lib/search-layout";

/** @hime5 web.shared.guild-message.api.search-hooks-server.one-publish */
const ONE_PUBLISH = 1;
/** @hime5 web.shared.guild-message.api.search-hooks-server.no-delay */
const NO_DELAY = 0;

/** @hime5 web.shared.guild-message.api.search-hooks-server.hook-target */
export type HookTarget = Readonly<{
  db: DrizzleSqliteDODatabase;
  alarms: Alarms;
  bucket: Readonly<R2Bucket>;
  guildId: Option.Option<string>;
}>;

/** @hime5 web.shared.guild-message.api.search-hooks-server.search-hooks */
export type SearchHooks = Readonly<{
  forget: (rows: readonly TrackedRow[]) => Effect.Effect<void>;
  flushLater: () => Effect.Effect<void>;
  scheduleAt: (at: number) => Effect.Effect<void>;
  publish: (flush: Flush) => Effect.Effect<void>;
  vectors: () => Effect.Effect<void>;
  clearFiles: () => Effect.Effect<void>;
}>;

export const searchHooks = ({ db, alarms, bucket, guildId }: HookTarget): SearchHooks => {
  const publishing = Semaphore.makeUnsafe(ONE_PUBLISH);
  const named = (run: (id: string) => Effect.Effect<void>): Effect.Effect<void> =>
    Option.match(guildId, {
      onNone: () => Effect.logWarning("Guild store has no name; search is skipped"),
      onSome: run,
    });
  const publishHead = named((id) =>
    publishing.withPermit(writeSearchHead({ db, bucket, guildId: id })),
  );
  return {
    forget: (rows) => forgetRows({ db, alarms, rows, publishHead }),
    flushLater: () => scheduleSearch({ db, alarms, delay: FLUSH_DELAY_MS }),
    scheduleAt: (at) =>
      Clock.currentTimeMillis.pipe(
        Effect.flatMap((now) =>
          scheduleSearch({ db, alarms, delay: Math.max(at - now, NO_DELAY) }),
        ),
      ),
    publish: (flush) =>
      named((id) =>
        publishing.withPermit(publishGuild({ db, alarms, bucket, guildId: id, flush })),
      ),
    vectors: () =>
      named((id) =>
        publishing.withPermit(publishGuildVectors({ db, alarms, bucket, guildId: id })),
      ),
    clearFiles: () => named((id) => deletePrefix({ bucket, guildId: id })),
  };
};

export { nextVersion } from "#/shared/guild-message/api/search-alarm.server";
