import { it } from "@effect/vitest";
import { DateTime, Effect, Option, Layer } from "effect";
import { expect } from "vite-plus/test";

import {
  atomic,
  query,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  user,
  databaseLayer,
} from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { disconnectApp, listConnectedApps } from "./connected-apps.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.shared.auth.connected-apps-server.scopes */
const SCOPES = ["openid"];
/** @hime5 web.test.shared.auth.connected-apps-server.connected-at */
const CONNECTED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));
/** @hime5 web.test.shared.auth.connected-apps-server.older-refresh-at */
const OLDER_REFRESH_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-02T00:00:00Z"));
/** @hime5 web.test.shared.auth.connected-apps-server.refreshed-at */
const REFRESHED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-03T00:00:00Z"));
/** @hime5 web.test.shared.auth.connected-apps-server.dates */
const DATES = { connectedAt: CONNECTED_AT.getTime(), updatedAt: REFRESHED_AT.getTime() };

/** @hime5 web.test.shared.auth.connected-apps-server.grant */
type Grant = Readonly<{ userId: string; clientId: string }>;

const seedUser = (id: string): Effect.Effect<void, never, Database> =>
  query((db) =>
    db.insert(user).values({ id, name: id, email: `${id}@users.discord.invalid` }),
  ).pipe(Effect.asVoid);

const seedClient = (
  clientId: string,
  name: Option.Option<string>,
): Effect.Effect<void, never, Database> =>
  query((db) =>
    db
      .insert(oauthClient)
      .values({ id: clientId, clientId, name: Option.getOrNull(name), redirectUris: [] }),
  ).pipe(Effect.asVoid);

const seedGrant = ({ userId, clientId }: Grant): Effect.Effect<void, never, Database> => {
  const id = `${userId}-${clientId}`;
  return atomic((db) => [
    db
      .insert(oauthConsent)
      .values({ id, clientId, userId, scopes: SCOPES, createdAt: CONNECTED_AT }),
    db.insert(oauthRefreshToken).values({
      id: `${id}-old`,
      token: `refresh-${id}-old`,
      clientId,
      userId,
      scopes: SCOPES,
      createdAt: OLDER_REFRESH_AT,
    }),
    db.insert(oauthRefreshToken).values({
      id,
      token: `refresh-${id}`,
      clientId,
      userId,
      scopes: SCOPES,
      createdAt: REFRESHED_AT,
    }),
    db
      .insert(oauthAccessToken)
      .values({ id, token: `access-${id}`, clientId, userId, refreshId: id, scopes: SCOPES }),
  ]).pipe(Effect.asVoid);
};

/** @hime5 web.test.shared.auth.connected-apps-server.token-count */
const tokenCount = Effect.all(
  {
    refresh: query((db) => db.select().from(oauthRefreshToken)),
    access: query((db) => db.select().from(oauthAccessToken)),
  },
  { concurrency: 1 },
).pipe(Effect.map(({ refresh, access }) => ({ refresh: refresh.length, access: access.length })));

it.effect("lists the apps a user connected, named by the client", () =>
  Effect.gen(function* listed() {
    yield* seedUser("u1");
    yield* seedClient("claude", Option.some("Claude"));
    yield* seedClient("nameless", Option.none());
    yield* seedGrant({ userId: "u1", clientId: "claude" });
    yield* seedGrant({ userId: "u1", clientId: "nameless" });
    const apps = yield* listConnectedApps("u1");

    expect(apps).toStrictEqual([
      { clientId: "claude", name: "Claude", ...DATES },
      { clientId: "nameless", name: "nameless", ...DATES },
    ]);
  }).pipe(withDatabase),
);

const seedGrants = (grants: readonly Grant[]): Effect.Effect<void, never, Database> =>
  Effect.forEach(grants, seedGrant, { concurrency: 1, discard: true });

it.effect("disconnects one app of one user and keeps every other grant", () =>
  Effect.gen(function* disconnected() {
    yield* Effect.forEach(["u3", "u4"], seedUser, { concurrency: 1, discard: true });
    yield* seedClient("claude-2", Option.some("Claude"));
    yield* seedClient("other-2", Option.some("Other"));
    yield* seedGrants([
      { userId: "u3", clientId: "claude-2" },
      { userId: "u3", clientId: "other-2" },
      { userId: "u4", clientId: "claude-2" },
    ]);
    yield* disconnectApp({ userId: "u3", clientId: "claude-2" });
    const remaining = yield* Effect.all(
      {
        u3: listConnectedApps("u3"),
        u4: listConnectedApps("u4"),
        tokens: tokenCount,
      },
      { concurrency: 1 },
    );

    expect(remaining).toStrictEqual({
      u3: [{ clientId: "other-2", name: "Other", ...DATES }],
      u4: [{ clientId: "claude-2", name: "Claude", ...DATES }],
      tokens: { refresh: 8, access: 4 },
    });
  }).pipe(withDatabase),
);
