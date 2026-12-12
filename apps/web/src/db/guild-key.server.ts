import { eq } from "drizzle-orm";
import { Array, Effect, Option } from "effect";

import type { Database } from "#/db/index.server";

import { query } from "./client.server.ts";
import { guild } from "./guild.table.ts";

export const wrappedKeyOf = (
  guildId: string,
): Effect.Effect<Option.Option<string>, never, Database> =>
  query((db) =>
    db.select({ wrappedKey: guild.wrappedKey }).from(guild).where(eq(guild.id, guildId)),
  ).pipe(Effect.map((rows) => Option.map(Array.head(rows), ({ wrappedKey }) => wrappedKey)));
