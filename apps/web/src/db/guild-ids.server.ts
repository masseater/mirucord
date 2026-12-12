import { Array, Effect, pipe } from "effect";

import type { Database } from "#/db/index.server";

import { query } from "./client.server.ts";
import { guild } from "./guild.table.ts";

export const listGuildIds: Effect.Effect<readonly string[], never, Database> = query((db) =>
  db.select({ id: guild.id }).from(guild),
).pipe(
  Effect.map((rows) =>
    pipe(
      rows,
      Array.map(({ id }) => id),
    ),
  ),
);
