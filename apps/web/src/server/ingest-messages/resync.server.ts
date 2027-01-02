import { Effect } from "effect";

import type { Database } from "#/db/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { enqueueCatchUps, reconcileMembership } from "#/guild-ingest/index.server";

import { whenIngestEnabled } from "./ingest-flag.server.ts";
import { rewrapWhileRotating } from "./rewrap-keys.server.ts";
import { startMigration } from "./start-migration.server.ts";

export const resyncGuilds: Effect.Effect<void, DiscordRequestError, Database> = whenIngestEnabled(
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
