import { and, eq, inArray, or } from "drizzle-orm";
import { Array, Effect, pipe } from "effect";

import { BACKFILL, BOT_ACCESS, channel, db } from "#/shared/db/index.server";
import { MESSAGE_TYPES } from "#/shared/guild-ingest/channel-kind";
import type { ConsentScope } from "#/shared/guild-ingest/consent-scope";
import { enqueue, enqueueMembers } from "#/shared/guild-ingest/enqueue.server";
import { loadScope } from "#/shared/guild-ingest/load-scope.server";
import { purgeOutOfScope } from "#/shared/guild-ingest/purge-channel.server";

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

const enqueueReadable = ({ guildId, reach }: IngestRefresh): Effect.Effect<void> =>
  Effect.promise(() =>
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

const enqueueInScope = (refresh: IngestRefresh, scope: ConsentScope): Effect.Effect<void> => {
  if (scope.status === "awaiting") {
    return Effect.void;
  }
  return enqueueReadable(refresh);
};

const refreshIngestOf = (refresh: IngestRefresh): Effect.Effect<void> =>
  loadScope(refresh.guildId).pipe(
    Effect.tap((scope) => purgeOutOfScope({ guildId: refresh.guildId, scope })),
    Effect.flatMap((scope) => enqueueInScope(refresh, scope)),
  );

export const refreshIngest = (guildId: string): Effect.Effect<void> =>
  refreshIngestOf({ guildId, reach: "all" });

export const refreshConsented = (guildId: string): Effect.Effect<void> =>
  refreshIngest(guildId).pipe(Effect.andThen(enqueueMembers(guildId)));

export const refreshPendingIngest = (guildId: string): Effect.Effect<void> =>
  refreshIngestOf({ guildId, reach: BACKFILL.pending });
