import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import { query, linkedAccount } from "#/db/index.server";
import { withDatabase } from "#/test-support/index.test.support";

import {
  ACCESS_TOKEN,
  discordConnections,
  OWNER,
  revoked,
  seedConnectionsAccount,
  storedToken,
} from "./connections-account.test.support.ts";
import {
  loadLinkedAccounts,
  publishLinkedAccounts,
  withdrawLinkedAccounts,
} from "./linked-account-store.server.ts";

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
