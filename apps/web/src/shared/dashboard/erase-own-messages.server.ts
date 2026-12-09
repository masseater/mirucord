import { eq } from "drizzle-orm";
import { Array, Effect } from "effect";

import { db, guild } from "#/shared/db/index.server";
import { guildStore } from "#/shared/guild-message/index.server";

/** @hime5 web.shared.dashboard.erase-own-messages-server.erase-result */
export type EraseResult = Readonly<{ status: "erased" }> | Readonly<{ status: "notFound" }>;

export const eraseOwnMessages = ({
  guildId,
  authorId,
}: Readonly<{ guildId: string; authorId: string }>): Effect.Effect<EraseResult> =>
  Effect.promise(() => db.select({ id: guild.id }).from(guild).where(eq(guild.id, guildId))).pipe(
    Effect.flatMap((found): Effect.Effect<EraseResult> => {
      if (Array.isReadonlyArrayEmpty(found)) {
        return Effect.succeed({ status: "notFound" });
      }
      return Effect.promise(() => guildStore(guildId).eraseAuthor(authorId)).pipe(
        Effect.as<EraseResult>({ status: "erased" }),
      );
    }),
  );
