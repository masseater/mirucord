import { Array, Effect } from "effect";

import { query, message } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { enqueueMigration } from "./enqueue-migration.server.ts";

/** @hime5 web.features.ingest-messages.api.migrate-messages-server.any-row */
const ANY_ROW = 1;

export const startMigration: Effect.Effect<void, never, Database> = query((db) =>
  db.select({ id: message.id }).from(message).limit(ANY_ROW),
).pipe(
  Effect.flatMap((rows) => {
    if (Array.isReadonlyArrayEmpty(rows)) {
      return Effect.void;
    }
    return enqueueMigration;
  }),
);
