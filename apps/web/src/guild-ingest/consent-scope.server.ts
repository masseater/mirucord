import { and, eq, inArray, or } from "drizzle-orm";
import { Array, Effect, pipe } from "effect";

import { BACKFILL, BOT_ACCESS, channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { MESSAGE_TYPES } from "./channel-kind.ts";
import type { ConsentScope } from "./consent-scope.ts";
import { enqueue, enqueueMembers } from "./enqueue.server.ts";
import { loadScope } from "./load-scope.server.ts";
import { purgeOutOfScope } from "./purge-channel.server.ts";

/** @hime5 web.shared.guild-ingest.consent-scope-server.readable-messages */
const READABLE_MESSAGES = and(
  eq(channel.botAccess, BOT_ACCESS.readable),
  inArray(channel.type, [...MESSAGE_TYPES]),
);

/** @hime5 web.shared.guild-ingest.consent-scope-server.ingest-reach */
const INGEST_REACH = {
  all: and(
    READABLE_MESSAGES,
    or(eq(channel.archive, "open"), eq(channel.backfill, BACKFILL.pending)),
  ),
  pending: and(READABLE_MESSAGES, eq(channel.backfill, BACKFILL.pending)),
} as const;

type IngestReach = keyof typeof INGEST_REACH;

/** @hime5 web.shared.guild-ingest.consent-scope-server.ingest-refresh */
type IngestRefresh = Readonly<{ guildId: string; reach: IngestReach }>;

const enqueueReadable = ({ guildId, reach }: IngestRefresh): Effect.Effect<void, never, Database> =>
  query((db) =>
    db
      .select({ id: channel.id })
      .from(channel)
      .where(and(eq(channel.guildId, guildId), INGEST_REACH[reach])),
  ).pipe(
    Effect.flatMap((rows) =>
      enqueue(
        pipe(
          rows,
          Array.map(({ id }) => ({ guildId, channelId: id })),
        ),
      ),
    ),
  );

const enqueueInScope = (
  refresh: IngestRefresh,
  scope: ConsentScope,
): Effect.Effect<void, never, Database> => {
  if (scope.status === "awaiting") {
    return Effect.void;
  }
  return enqueueReadable(refresh);
};

const refreshIngestOf = (refresh: IngestRefresh): Effect.Effect<void, never, Database> =>
  loadScope(refresh.guildId).pipe(
    Effect.tap((scope) => purgeOutOfScope({ guildId: refresh.guildId, scope })),
    Effect.flatMap((scope) => enqueueInScope(refresh, scope)),
  );

export const refreshIngest = (guildId: string): Effect.Effect<void, never, Database> =>
  refreshIngestOf({ guildId, reach: "all" });

export const refreshConsented = (guildId: string): Effect.Effect<void, never, Database> =>
  refreshIngest(guildId).pipe(Effect.andThen(enqueueMembers(guildId)));

export const refreshPendingIngest = (guildId: string): Effect.Effect<void, never, Database> =>
  refreshIngestOf({ guildId, reach: BACKFILL.pending });
