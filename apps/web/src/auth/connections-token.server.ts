import { and, eq, ne } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option, pipe, String as Str } from "effect";

import { account, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { getAuth } from "./auth.server.ts";
import type { SignedInUser } from "./discord-user.server.ts";

/** @hime5 web.shared.auth.connections-token-server.discord-provider */
const DISCORD_PROVIDER = "discord";
/** @hime5 web.shared.auth.connections-token-server.connections-scope */
const CONNECTIONS_SCOPE = "connections";
/** @hime5 web.shared.auth.connections-token-server.sign-in-scope */
const SIGN_IN_SCOPE = "identify";
/** @hime5 web.shared.auth.connections-token-server.no-token */
const NO_TOKEN = Option.getOrNull(Option.none<string>());
/** @hime5 web.shared.auth.connections-token-server.no-expiry */
const NO_EXPIRY = Option.getOrNull(Option.none<Date>());

export type TokenOwner = Pick<SignedInUser, "userId" | "discordUserId">;

const ownAccount = ({ userId, discordUserId }: TokenOwner): Option.Option<SQL> =>
  Option.fromUndefinedOr(
    and(
      eq(account.userId, userId),
      eq(account.providerId, DISCORD_PROVIDER),
      eq(account.accountId, discordUserId),
    ),
  );

const grantsConnections = (scope: string | null): boolean =>
  Option.exists(Option.fromNullOr(scope), (granted) =>
    Array.contains(Str.split(/[\s,]+/u)(granted), CONNECTIONS_SCOPE),
  );

const dropOtherDiscordAccounts = ({
  userId,
  discordUserId,
}: TokenOwner): Effect.Effect<void, never, Database> =>
  query((db) =>
    db
      .delete(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, DISCORD_PROVIDER),
          ne(account.accountId, discordUserId),
        ),
      ),
  ).pipe(Effect.asVoid);

const accessTokenOf =
  (userId: string) =>
  (accountId: string): Effect.Effect<Option.Option<string>> =>
    Effect.promise(() => getAuth().api.getAccessToken({ body: { accountId, userId } })).pipe(
      Effect.map(({ accessToken }) => Option.fromUndefinedOr(accessToken)),
    );

export const connectionsTokenOf = (
  owner: TokenOwner,
): Effect.Effect<Option.Option<string>, never, Database> =>
  dropOtherDiscordAccounts(owner).pipe(
    Effect.andThen(
      query((db) =>
        db
          .select({ id: account.id, scope: account.scope })
          .from(account)
          .where(Option.getOrUndefined(ownAccount(owner))),
      ),
    ),
    Effect.flatMap((rows) =>
      pipe(
        rows,
        Array.findFirst(({ scope }) => grantsConnections(scope)),
        Option.match({
          onNone: () => Effect.succeedNone,
          onSome: ({ id }) => accessTokenOf(owner.userId)(id),
        }),
      ),
    ),
    Effect.orElseSucceed(() => Option.none<string>()),
  );

export const forgetConnectionsToken = (owner: TokenOwner): Effect.Effect<void, never, Database> =>
  query((db) =>
    db
      .update(account)
      .set({
        accessToken: NO_TOKEN,
        refreshToken: NO_TOKEN,
        accessTokenExpiresAt: NO_EXPIRY,
        scope: SIGN_IN_SCOPE,
      })
      .where(Option.getOrUndefined(ownAccount(owner))),
  ).pipe(Effect.asVoid);
