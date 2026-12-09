import { DateTime, Duration, Function } from "effect";

import { BOT_ACCESS } from "#/shared/db/index";
import type { BotAccessStatus } from "#/shared/db/index";

/** @hime5 web.shared.guild-ingest.bot-access.data-first-arity */
const DATA_FIRST_ARITY = 2;
/** @hime5 web.shared.guild-ingest.bot-access.retention-days */
const RETENTION_DAYS = 30;
/** @hime5 web.shared.guild-ingest.bot-access.hidden-retention */
const HIDDEN_RETENTION = Duration.days(RETENTION_DAYS);

/** @hime5 web.shared.guild-ingest.bot-access.bot-access */
export type BotAccess =
  | Readonly<{ status: Extract<BotAccessStatus, "readable"> }>
  | Readonly<{ status: Extract<BotAccessStatus, "hidden">; since: DateTime.Utc }>;

export const observeAccess = ({
  readable,
  previous,
  now,
}: Readonly<{ readable: boolean; previous: BotAccess; now: DateTime.Utc }>): BotAccess => {
  if (readable) {
    return { status: BOT_ACCESS.readable };
  }
  if (previous.status === BOT_ACCESS.hidden) {
    return previous;
  }
  return { status: BOT_ACCESS.hidden, since: now };
};

export const isPastRetention: {
  (now: DateTime.Utc): (access: BotAccess) => boolean;
  (access: BotAccess, now: DateTime.Utc): boolean;
} = Function.dual(
  DATA_FIRST_ARITY,
  (access: BotAccess, now: DateTime.Utc): boolean =>
    access.status === BOT_ACCESS.hidden &&
    DateTime.isGreaterThanOrEqualTo(now, DateTime.addDuration(access.since, HIDDEN_RETENTION)),
);
