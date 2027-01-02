import { Clock, Effect, Option } from "effect";

/** @hime5 web.shared.guild-message.api.search-schedule-server.flush-delay-ms */
export const FLUSH_DELAY_MS = 300_000;

/** @hime5 web.shared.guild-message.api.search-alarm-server.alarms */
export type Alarms = Readonly<{
  current: () => Promise<number | null>;
  set: (at: number) => Promise<void>;
}>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.alarmed */
export type Alarmed = Readonly<{ alarms: Alarms }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.scheduled */
export type Scheduled = Alarmed & Readonly<{ delay: number }>;

/** @hime5 web.shared.guild-message.api.search-alarm-server.published */
export type Published = Alarmed & Readonly<{ bucket: Readonly<R2Bucket>; guildId: string }>;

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

export const scheduleFlush = (alarms: Alarms): Effect.Effect<void> =>
  scheduleSearch({ alarms, delay: FLUSH_DELAY_MS });
