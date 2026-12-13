import { and, eq, max } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import {
  atomic,
  query,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
} from "#/db/index.server";
import type { Database } from "#/db/index.server";

/** @hime5 web.shared.auth.connected-apps-server.connected-app */
export type ConnectedApp = Readonly<{
  clientId: string;
  name: string;
  connectedAt: number | null;
  updatedAt: number | null;
}>;

/** @hime5 web.shared.auth.connected-apps-server.app-grant */
export type AppGrant = Readonly<{ userId: string; clientId: string }>;

export const listConnectedApps = (
  userId: string,
): Effect.Effect<readonly ConnectedApp[], never, Database> =>
  query((db) => {
    const latestRefresh = db
      .select({
        clientId: oauthRefreshToken.clientId,
        refreshedAt: max(oauthRefreshToken.createdAt).as("refreshed_at"),
      })
      .from(oauthRefreshToken)
      .where(eq(oauthRefreshToken.userId, userId))
      .groupBy(oauthRefreshToken.clientId)
      .as("latest_refresh");
    return db
      .select({
        clientId: oauthConsent.clientId,
        name: oauthClient.name,
        connectedAt: oauthConsent.createdAt,
        consentUpdatedAt: oauthConsent.updatedAt,
        refreshedAt: latestRefresh.refreshedAt,
      })
      .from(oauthConsent)
      .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
      .leftJoin(latestRefresh, eq(latestRefresh.clientId, oauthConsent.clientId))
      .where(eq(oauthConsent.userId, userId));
  }).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ clientId, name, connectedAt, consentUpdatedAt, refreshedAt }) => ({
          clientId,
          name: Option.getOrElse(Option.fromNullOr(name), () => clientId),
          connectedAt: Option.fromNullOr(connectedAt).pipe(
            Option.map((date) => date.getTime()),
            Option.getOrNull,
          ),
          updatedAt: Option.fromNullOr(refreshedAt ?? consentUpdatedAt).pipe(
            Option.map((date) => date.getTime()),
            Option.getOrNull,
          ),
        })),
      ),
    ),
  );

export const disconnectApp = ({
  userId,
  clientId,
}: AppGrant): Effect.Effect<void, never, Database> => {
  const refreshTokens = and(
    eq(oauthRefreshToken.userId, userId),
    eq(oauthRefreshToken.clientId, clientId),
  );
  const accessTokens = and(
    eq(oauthAccessToken.userId, userId),
    eq(oauthAccessToken.clientId, clientId),
  );
  const consents = and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId));
  return atomic((db) => [
    db.delete(oauthRefreshToken).where(refreshTokens),
    db.delete(oauthAccessToken).where(accessTokens),
    db.delete(oauthConsent).where(consents),
  ]).pipe(Effect.asVoid);
};
