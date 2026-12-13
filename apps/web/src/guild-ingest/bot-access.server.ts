import { DateTime, Option } from "effect";

import { BOT_ACCESS } from "#/db";

import type { BotAccess } from "./bot-access.ts";

/** @hime5 web.shared.guild-ingest.bot-access-server.access-columns */
export type AccessColumns = Readonly<{ botAccess: BotAccess["status"]; hiddenAt: number | null }>;

export const accessOf = ({ botAccess, hiddenAt }: AccessColumns): BotAccess =>
  Option.fromNullOr(hiddenAt).pipe(
    Option.filter(() => botAccess === BOT_ACCESS.hidden),
    Option.match({
      onNone: (): BotAccess => ({ status: BOT_ACCESS.readable }),
      onSome: (since): BotAccess => ({
        status: BOT_ACCESS.hidden,
        since: DateTime.makeUnsafe(since),
      }),
    }),
  );

export const columnsOf = (access: BotAccess): AccessColumns => {
  if (access.status === BOT_ACCESS.hidden) {
    return { botAccess: BOT_ACCESS.hidden, hiddenAt: DateTime.toEpochMillis(access.since) };
  }
  return { botAccess: BOT_ACCESS.readable, hiddenAt: Option.getOrNull(Option.none<number>()) };
};
