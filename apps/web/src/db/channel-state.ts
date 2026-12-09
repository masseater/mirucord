/** @hime5 web.shared.db.channel-state.backfill */
export const BACKFILL = {
  pending: "pending",
  done: "done",
} as const;

export const BACKFILLS = [BACKFILL.pending, BACKFILL.done] as const;

/** @hime5 web.shared.db.channel-state.bot-access */
export const BOT_ACCESS = {
  readable: "readable",
  hidden: "hidden",
} as const;

export const BOT_ACCESSES = [BOT_ACCESS.readable, BOT_ACCESS.hidden] as const;

export type BotAccessStatus = (typeof BOT_ACCESSES)[number];

export type Backfill = (typeof BACKFILLS)[number];
