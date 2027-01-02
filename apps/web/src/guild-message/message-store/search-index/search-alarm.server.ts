import { Clock, Effect, Option } from "effect";

import type { Database } from "#/db/index.server";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { scheduleFlush, scheduleSearch } from "#/guild-message/search-schedule.server.ts";
import type { Alarmed, Published } from "#/guild-message/search-schedule.server.ts";
import { searchLedger } from "#/guild-message/search-state/index.server.ts";
import type { TrackedRow } from "#/guild-message/store-types.ts";

import { reindexMissing } from "./reindex.server.ts";
import { publishSearch } from "./search-publish.server.ts";
import type { Flush } from "./search-recent.server.ts";

/** @hime5 web.shared.guild-message.api.search-alarm-server.no-delay */
const NO_DELAY = 0;

/** @hime5 web.shared.guild-message.api.search-alarm-server.forgotten */
export type Forgotten = Alarmed &
  Readonly<{ rows: readonly TrackedRow[]; publishHead: Effect.Effect<void, never, GuildDatabase> }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.flushing */
export type Flushing = Published & Readonly<{ flush: Flush }>;

export const forgetRows = ({
  alarms,
  rows,
  publishHead,
}: Forgotten): Effect.Effect<void, never, GuildDatabase> => {
  const published = publishHead.pipe(Effect.andThen(scheduleFlush(alarms)));
  return Effect.all(
    { now: Clock.currentTimeMillis, positions: searchLedger.positions(rows) },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap(({ now, positions }) => searchLedger.invalidate(positions, now)),
    Effect.flatMap((changed) => Effect.when(published, Effect.succeed(changed))),
    Effect.asVoid,
  );
};

const scheduleNext = (alarmed: Alarmed, next: Option.Option<number>): Effect.Effect<void> =>
  Option.match(next, {
    onNone: () => Effect.void,
    onSome: (at) =>
      Clock.currentTimeMillis.pipe(
        Effect.flatMap((now) =>
          scheduleSearch({ ...alarmed, delay: Math.max(at - now, NO_DELAY) }),
        ),
      ),
  });

const publishIndexed = (published: Flushing): Effect.Effect<void, never, GuildDatabase> => {
  const { bucket, guildId, flush } = published;
  return Clock.currentTimeMillis.pipe(
    Effect.flatMap((now) => publishSearch({ bucket, guildId, now, flush })),
    Effect.flatMap((next) => scheduleNext(published, next)),
  );
};

const afterReindex = (
  published: Flushing,
  remaining: boolean,
): Effect.Effect<void, never, GuildDatabase> => {
  if (remaining) {
    return scheduleSearch({ ...published, delay: NO_DELAY });
  }
  return publishIndexed(published);
};

export const publishGuild = (
  published: Flushing,
): Effect.Effect<void, never, Database | GuildDatabase> =>
  reindexMissing({ guildId: published.guildId }).pipe(
    Effect.flatMap((remaining) => afterReindex(published, remaining)),
  );
