import { and, eq } from "drizzle-orm";
import { Array, Effect, Option } from "effect";

import { account, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { getAuth } from "./auth.server.ts";

/** @hime5 web.shared.auth.discord-user-server.discord-provider */
const DISCORD_PROVIDER = "discord";

/** @hime5 web.shared.auth.discord-user-server.signed-in-user */
export type SignedInUser = Readonly<{ userId: string; name: string; discordUserId: string }>;

export const discordUserIdOf = (
  userId: string,
): Effect.Effect<Option.Option<string>, never, Database> =>
  query((db) =>
    db
      .select({ accountId: account.accountId })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, DISCORD_PROVIDER)))
      .orderBy(account.createdAt),
  ).pipe(Effect.map((rows) => Option.map(Array.head(rows), ({ accountId }) => accountId)));

export const signedInUser = (
  request: Request,
): Effect.Effect<Option.Option<SignedInUser>, never, Database> =>
  Effect.promise(() => getAuth().api.getSession({ headers: request.headers })).pipe(
    Effect.flatMap((session) =>
      Option.match(Option.fromNullOr(session), {
        onNone: () => Effect.succeedNone,
        onSome: ({ user }) =>
          discordUserIdOf(user.id).pipe(
            Effect.map(
              Option.map((discordUserId) => ({ userId: user.id, name: user.name, discordUserId })),
            ),
          ),
      }),
    ),
  );
