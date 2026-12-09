import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Clock, Effect, Option } from "effect";

import { reindexMissing } from "#/shared/guild-message/api/reindex.server";
import { searchLedger } from "#/shared/guild-message/api/search-ledger.server";
import { publishSearch } from "#/shared/guild-message/api/search-publish.server";
import type { Flush } from "#/shared/guild-message/api/search-recent.server";
import type { TrackedRow } from "#/shared/guild-message/api/store-types";
import { FLUSH_DELAY_MS } from "#/shared/guild-message/lib/search-layout";

/** @hime5 web.shared.guild-message.api.search-alarm-server.no-delay */
const NO_DELAY = 0;

/** @hime5 web.shared.guild-message.api.search-alarm-server.alarms */
export type Alarms = Readonly<{
  current: () => Promise<number | null>;
  set: (at: number) => Promise<void>;
}>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.alarmed */
export type Alarmed = Readonly<{ db: DrizzleSqliteDODatabase; alarms: Alarms }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.scheduled */
export type Scheduled = Alarmed & Readonly<{ delay: number }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.forgotten */
export type Forgotten = Alarmed &
  Readonly<{ rows: readonly TrackedRow[]; publishHead: Effect.Effect<void> }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.published */
export type Published = Alarmed & Readonly<{ bucket: Readonly<R2Bucket>; guildId: string }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.flushing */
export type Flushing = Published & Readonly<{ flush: Flush }>;

export const scheduleSearch = ({ alarms, delay }: Scheduled): Effect.Effect<void> =>
  Effect.all(
    {
      now: Clock.currentTimeMillis,
      current: Effect.promise(() => alarms.current()),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap(({ now, current }) => {
      const wanted = now + delay;
      const later = Option.match(Option.fromNullOr(current), {
        onNone: () => true,
        onSome: (scheduled) => scheduled > wanted,
      });
      return Effect.when(
        Effect.promise(() => alarms.set(wanted)),
        Effect.succeed(later),
      );
    }),
    Effect.asVoid,
  );

export const forgetRows = ({ db, alarms, rows, publishHead }: Forgotten): Effect.Effect<void> => {
  const published = publishHead.pipe(
    Effect.andThen(scheduleSearch({ db, alarms, delay: FLUSH_DELAY_MS })),
  );
  return Clock.currentTimeMillis.pipe(
    Effect.map((now) => searchLedger(db).invalidate(searchLedger(db).positions(rows), now)),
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

export const nextVersion = (db: DrizzleSqliteDODatabase): number => searchLedger(db).nextVersion();

const publishIndexed = (published: Flushing): Effect.Effect<void> => {
  const { db, bucket, guildId, flush } = published;
  return Clock.currentTimeMillis.pipe(
    Effect.flatMap((now) => publishSearch({ db, bucket, guildId, now, flush })),
    Effect.flatMap((next) => scheduleNext(published, next)),
  );
};

const afterReindex = (published: Flushing, remaining: boolean): Effect.Effect<void> => {
  if (remaining) {
    return scheduleSearch({ ...published, delay: NO_DELAY });
  }
  return publishIndexed(published);
};

export const publishGuild = (published: Flushing): Effect.Effect<void> =>
  reindexMissing({ store: published.db, guildId: published.guildId }).pipe(
    Effect.flatMap((remaining) => afterReindex(published, remaining)),
  );
