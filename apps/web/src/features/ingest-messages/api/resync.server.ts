import { Effect } from "effect";

import { whenIngestEnabled } from "#/features/ingest-messages/api/ingest-flag.server";
import { startMigration } from "#/features/ingest-messages/api/migrate-messages.server";
import { rewrapWhileRotating } from "#/features/ingest-messages/api/rewrap-keys.server";
import { syncMembers } from "#/features/ingest-messages/api/store-members.server";
import { syncOneGuild } from "#/features/ingest-messages/api/sync-guilds.server";
import type { DiscordRequestError } from "#/shared/discord/index.server";
import { refreshIngest } from "#/shared/guild-ingest/consent-scope.server";
import { enqueueCatchUps } from "#/shared/guild-ingest/enqueue.server";
import { reconcileMembership } from "#/shared/guild-ingest/guild-membership.server";

export const resyncGuilds: Effect.Effect<void, DiscordRequestError> = whenIngestEnabled(
  Effect.gen(function* resync() {
    yield* rewrapWhileRotating;
    const { admitted } = yield* reconcileMembership;
    yield* enqueueCatchUps(admitted);
    yield* startMigration;
    yield* Effect.logInfo("Gateway session started; catching up every server").pipe(
      Effect.annotateLogs({ guilds: admitted.length }),
    );
  }),
);

export const catchUpGuild = (guildId: string): Effect.Effect<void, DiscordRequestError> =>
  syncOneGuild(guildId).pipe(
    Effect.andThen(syncMembers(guildId)),
    Effect.andThen(refreshIngest(guildId)),
  );
