import { eq } from "drizzle-orm";
import { Effect, Option } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { FLUSH_DELAY_MS } from "#/guild-message/search-schedule.server.ts";
import {
  EARLIEST,
  recentOf,
  sealedOf,
  searchLedger,
  searchInvalid,
} from "#/guild-message/search-state/index.server.ts";
import type { Segment } from "#/guild-message/search-state/index.server.ts";

/** @hime5 web.shared.guild-message.api.search-recent-server.flush */
export type Flush = "due" | "now";

/** @hime5 web.shared.guild-message.api.search-recent-server.recent-check */
export type RecentCheck = Readonly<{ now: number; flush: Flush }>;

const hasInvalid = (segment: Segment): InGuild<boolean> =>
  guildQuery((db) =>
    db
      .select({ segment: searchInvalid.segment })
      .from(searchInvalid)
      .where(eq(searchInvalid.segment, segment.name))
      .get(),
  ).pipe(Effect.map((found) => Option.isSome(Option.fromUndefinedOr(found))));

const recentIsStale = (
  segments: readonly Segment[],
  recent: Option.Option<Segment>,
  sealedChanged: boolean,
): InGuild<boolean> => {
  if (sealedChanged) {
    return Effect.succeed(true);
  }
  return searchLedger.latestPending(sealedOf(segments)).pipe(
    Effect.flatMap((newest) =>
      Option.match(recent, {
        onNone: () => Effect.succeed(newest > EARLIEST),
        onSome: (segment) => {
          if (newest > segment.builtThrough) {
            return Effect.succeed(true);
          }
          return hasInvalid(segment);
        },
      }),
    ),
  );
};

const dueAt = (recent: Option.Option<Segment>): number =>
  Option.match(recent, {
    onNone: () => EARLIEST,
    onSome: ({ builtAt }) => builtAt + FLUSH_DELAY_MS,
  });

/** @hime5 web.shared.guild-message.api.search-recent-server.recent-plan */
export type RecentPlan = Readonly<{ rebuild: boolean; waitUntil: Option.Option<number> }>;

/** @hime5 web.shared.guild-message.api.search-recent-server.plan-check */
export type PlanCheck = RecentCheck & Readonly<{ sealedChanged: boolean }>;

const mayWait = ({ flush, sealedChanged }: PlanCheck): boolean => flush === "due" && !sealedChanged;

const isWaiting = (
  check: PlanCheck,
  segments: readonly Segment[],
  recent: Option.Option<Segment>,
): InGuild<boolean> => {
  if (!mayWait(check) || check.now >= dueAt(recent)) {
    return Effect.succeed(false);
  }
  return recentIsStale(segments, recent, false);
};

export const recentPlan = (check: PlanCheck): InGuild<RecentPlan> =>
  searchLedger.segments.pipe(
    Effect.flatMap((segments) => {
      const recent = recentOf(segments);
      return isWaiting(check, segments, recent).pipe(
        Effect.flatMap((waiting) => {
          const plan = (rebuild: boolean): RecentPlan => ({
            rebuild,
            waitUntil: recent.pipe(
              Option.liftPredicate(() => waiting),
              Option.map(() => dueAt(recent)),
            ),
          });
          if (waiting) {
            return Effect.succeed(plan(false));
          }
          return recentIsStale(segments, recent, check.sealedChanged).pipe(Effect.map(plan));
        }),
      );
    }),
  );
