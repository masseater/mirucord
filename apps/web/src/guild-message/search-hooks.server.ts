import { Clock, Effect, Option, Semaphore } from "effect";

import type { Database } from "#/db/index.server";

import type { GuildDatabase } from "./guild-database.server.ts";
import { forgetRows, publishGuild, scheduleSearch } from "./search-alarm.server.ts";
import type { Alarms } from "./search-alarm.server.ts";
import { deletePrefix } from "./search-files.server.ts";
import { writeSearchHead } from "./search-head.server.ts";
import { FLUSH_DELAY_MS } from "./search-layout.ts";
import type { Flush } from "./search-recent.server.ts";
import type { TrackedRow } from "./store-types.ts";
import { publishGuildVectors } from "./vector-alarm.server.ts";

/** @hime5 web.shared.guild-message.api.search-hooks-server.one-publish */
const ONE_PUBLISH = 1;
/** @hime5 web.shared.guild-message.api.search-hooks-server.no-delay */
const NO_DELAY = 0;

/** @hime5 web.shared.guild-message.api.search-hooks-server.hook-target */
export type HookTarget = Readonly<{
  alarms: Alarms;
  bucket: Readonly<R2Bucket>;
  guildId: Option.Option<string>;
}>;

/** @hime5 web.shared.guild-message.api.search-hooks-server.search-hooks */
export type SearchHooks = Readonly<{
  forget: (rows: readonly TrackedRow[]) => Effect.Effect<void, never, GuildDatabase>;
  flushLater: () => Effect.Effect<void>;
  scheduleAt: (at: number) => Effect.Effect<void>;
  publish: (flush: Flush) => Effect.Effect<void, never, Database | GuildDatabase>;
  vectors: () => Effect.Effect<void, never, Database | GuildDatabase>;
  clearFiles: () => Effect.Effect<void>;
}>;

export const searchHooks = ({ alarms, bucket, guildId }: HookTarget): SearchHooks => {
  const publishing = Semaphore.makeUnsafe(ONE_PUBLISH);
  const named = <Requirement>(
    run: (id: string) => Effect.Effect<void, never, Requirement>,
  ): Effect.Effect<void, never, Requirement> =>
    Option.match(guildId, {
      onNone: () => Effect.logWarning("Guild store has no name; search is skipped"),
      onSome: run,
    });
  const publishHead = named((id) =>
    publishing.withPermit(writeSearchHead({ bucket, guildId: id })),
  );
  return {
    forget: (rows) => forgetRows({ alarms, rows, publishHead }),
    flushLater: () => scheduleSearch({ alarms, delay: FLUSH_DELAY_MS }),
    scheduleAt: (at) =>
      Clock.currentTimeMillis.pipe(
        Effect.flatMap((now) => scheduleSearch({ alarms, delay: Math.max(at - now, NO_DELAY) })),
      ),
    publish: (flush) =>
      named((id) => publishing.withPermit(publishGuild({ alarms, bucket, guildId: id, flush }))),
    vectors: () =>
      named((id) => publishing.withPermit(publishGuildVectors({ alarms, bucket, guildId: id }))),
    clearFiles: () => named((id) => deletePrefix({ bucket, guildId: id })),
  };
};

export { nextVersion } from "./search-alarm.server.ts";
