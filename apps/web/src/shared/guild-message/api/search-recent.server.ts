import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Option } from "effect";

import {
  EARLIEST,
  recentOf,
  sealedOf,
  searchLedger,
} from "#/shared/guild-message/api/search-ledger.server";
import type { Segment } from "#/shared/guild-message/api/search-ledger.server";
import { FLUSH_DELAY_MS } from "#/shared/guild-message/lib/search-layout";
import { searchInvalid } from "#/shared/guild-message/model/search-segment.schema";

/** @hime5 web.shared.guild-message.api.search-recent-server.flush */
export type Flush = "due" | "now";

/** @hime5 web.shared.guild-message.api.search-recent-server.recent-check */
export type RecentCheck = Readonly<{ db: DrizzleSqliteDODatabase; now: number; flush: Flush }>;

const hasInvalid = (db: DrizzleSqliteDODatabase, segment: Segment): boolean => {
  const found = db
    .select({ segment: searchInvalid.segment })
    .from(searchInvalid)
    .where(eq(searchInvalid.segment, segment.name))
    .get();
  return Option.isSome(Option.fromUndefinedOr(found));
};

const recentIsStale = (
  { db }: RecentCheck,
  recent: Option.Option<Segment>,
  sealedChanged: boolean,
): boolean => {
  const newest = searchLedger(db).latestPending(sealedOf(searchLedger(db).segments()));
  return (
    sealedChanged ||
    Option.match(recent, {
      onNone: () => newest > EARLIEST,
      onSome: (segment) => newest > segment.builtThrough || hasInvalid(db, segment),
    })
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

const isWaiting = (check: PlanCheck, recent: Option.Option<Segment>): boolean =>
  mayWait(check) && check.now < dueAt(recent) && recentIsStale(check, recent, false);

export const recentPlan = (check: PlanCheck): RecentPlan => {
  const recent = recentOf(searchLedger(check.db).segments());
  const waiting = isWaiting(check, recent);
  return {
    rebuild: !waiting && recentIsStale(check, recent, check.sealedChanged),
    waitUntil: Option.map(
      Option.liftPredicate(recent, () => waiting),
      () => dueAt(recent),
    ),
  };
};
