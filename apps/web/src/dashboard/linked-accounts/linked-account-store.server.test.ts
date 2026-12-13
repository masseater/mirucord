import { it, afterAll, beforeAll, expect } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import type { RESTGetAPICurrentUserConnectionsResult, APIConnection } from "discord-api-types/v10";
import { ConnectionService, ConnectionVisibility } from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Effect, Option, DateTime, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { query, linkedAccount, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import {
  loadLinkedAccounts,
  publishLinkedAccounts,
  withdrawLinkedAccounts,
} from "./linked-account-store.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.access-token */
const ACCESS_TOKEN = "connections-token";

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.discord-api */
const DISCORD_API = "https://discord.com/api/v10";

const connectionOf = (
  type: ConnectionService,
  name: string,
  visibility: ConnectionVisibility,
): APIConnection => ({
  id: `${type}-${name}`,
  type,
  name,
  verified: type === ConnectionService.GitHub,
  friend_sync: false,
  show_activity: false,
  two_way_link: false,
  visibility,
});

const CONNECTIONS: RESTGetAPICurrentUserConnectionsResult = [
  connectionOf(ConnectionService.GitHub, "alice", ConnectionVisibility.Everyone),
  connectionOf(ConnectionService.Steam, "hidden", ConnectionVisibility.None),
  { ...connectionOf(ConnectionService.X, "gone", ConnectionVisibility.Everyone), revoked: true },
  connectionOf(ConnectionService.YouTube, "alice-tube", ConnectionVisibility.Everyone),
];

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.revoked */
const revoked: FormDataEntryValue[] = [];

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.discord-connections */
const discordConnections = [
  http.get(`${DISCORD_API}/users/@me/connections`, () => HttpResponse.json(CONNECTIONS)),
  http.post(`${DISCORD_API}/oauth2/token/revoke`, ({ request }) =>
    Effect.runPromise(
      Effect.promise(() => request.formData()).pipe(
        Effect.map((form) => {
          revoked.push(...form.getAll("token"));
          return HttpResponse.json({});
        }),
      ),
    ),
  ),
];

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.owner */
const OWNER = { userId: "linked-user", discordUserId: "701" };

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.insert-user */
const INSERT_USER =
  "INSERT INTO user (id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)";

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.seeded-at */
const SEEDED_AT = DateTime.toEpochMillis(DateTime.makeUnsafe("2026-11-01T00:00:00Z"));

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.insert-account */
const INSERT_ACCOUNT =
  "INSERT INTO account (id, account_id, provider_id, user_id, access_token, access_token_expires_at, scope, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.expires-at */
const EXPIRES_AT = DateTime.toEpochMillis(DateTime.makeUnsafe("2099-01-01T00:00:00Z"));

const seedConnectionsAccount: Effect.Effect<void> = Effect.promise(() =>
  env.DB.batch([
    env.DB.prepare(INSERT_USER).bind(
      OWNER.userId,
      OWNER.userId,
      `${OWNER.discordUserId}@users.discord.invalid`,
      SEEDED_AT,
      SEEDED_AT,
    ),
    env.DB.prepare(INSERT_ACCOUNT).bind(
      "linked-account-row",
      OWNER.discordUserId,
      "discord",
      OWNER.userId,
      ACCESS_TOKEN,
      EXPIRES_AT,
      "identify,connections",
      SEEDED_AT,
      SEEDED_AT,
    ),
  ]),
).pipe(Effect.asVoid);

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.select-token */
const SELECT_TOKEN = "SELECT access_token AS accessToken, scope FROM account WHERE user_id = ?";

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.stored-token */
const storedToken = Effect.promise(() =>
  env.DB.prepare(SELECT_TOKEN).bind(OWNER.userId).all(),
).pipe(Effect.map(({ results }) => results));

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.no-token */
const NO_TOKEN = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.network */
const network = setupNetwork();

beforeAll(() => {
  network.enable();
  network.use(...discordConnections);
  return Effect.runPromise(seedConnectionsAccount);
});

afterAll(() => {
  network.disable();
});

/** @hime5 web.test.features.dashboard.linked-accounts.api.linked-account-store-server.published-rows */
const publishedRows = query((db) =>
  db
    .select({ type: linkedAccount.type, name: linkedAccount.name })
    .from(linkedAccount)
    .where(eq(linkedAccount.userId, OWNER.userId)),
);

it.effect("offers only public connections, publishes the chosen ones and lets the token go", () =>
  Effect.gen(function* flow() {
    const offered = yield* loadLinkedAccounts(OWNER);
    const result = yield* publishLinkedAccounts({
      owner: OWNER,
      selected: [
        { type: "github", name: "alice" },
        { type: "steam", name: "hidden" },
      ],
    });
    const rows = yield* publishedRows;
    const token = yield* storedToken;
    const after = yield* loadLinkedAccounts(OWNER);

    expect({ offered, result, rows, token, revoked, after }).toStrictEqual({
      offered: {
        status: "choosing",
        published: [],
        choices: [
          { type: "github", name: "alice", verified: true, published: false },
          { type: "youtube", name: "alice-tube", verified: false, published: false },
        ],
      },
      result: { status: "published", count: 1 },
      rows: [{ type: "github", name: "alice" }],
      token: [{ accessToken: NO_TOKEN, scope: "identify" }],
      revoked: [ACCESS_TOKEN],
      after: { status: "idle", published: [{ type: "github", name: "alice", verified: true }] },
    });
  }).pipe(withDatabase),
);

it.effect("removes everything when the owner withdraws", () =>
  Effect.gen(function* withdraw() {
    yield* withdrawLinkedAccounts(OWNER);
    const rows = yield* publishedRows;

    expect(rows).toStrictEqual([]);
  }).pipe(withDatabase),
);
