import { eq } from "drizzle-orm";
import { Array, Effect } from "effect";

import { query, guild } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

/** @hime5 web.shared.dashboard.erase-own-messages-server.erase-result */
export type EraseResult = Readonly<{ status: "erased" }> | Readonly<{ status: "notFound" }>;

export const eraseOwnMessages = ({
  guildId,
  authorId,
}: Readonly<{ guildId: string; authorId: string }>): Effect.Effect<EraseResult, never, Database> =>
  query((db) => db.select({ id: guild.id }).from(guild).where(eq(guild.id, guildId))).pipe(
    Effect.flatMap((found): Effect.Effect<EraseResult> => {
      if (Array.isReadonlyArrayEmpty(found)) {
        return Effect.succeed({ status: "notFound" });
      }
      return Effect.promise(() => guildStore(guildId).eraseAuthor(authorId)).pipe(
        Effect.as<EraseResult>({ status: "erased" }),
      );
    }),
  );
