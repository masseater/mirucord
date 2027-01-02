import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Array, Effect, pipe, DateTime, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey } from "#/crypto/index.server";
import { channel, query, guild, atomic, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { catchUpGuild } from "./catch-up-guild.server.ts";
import { resyncGuilds } from "./resync.server.ts";

/** @hime5 web.test.features.ingest-messages.api.resync-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.resync-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

const namedGuild = (guildId: string): Effect.Effect<void, never, Database> =>
  createGuildKey.pipe(
    Effect.flatMap((wrappedKey) =>
      atomic((db) => [
        db.insert(guild).values({
          id: guildId,
          name: `guild ${guildId}`,
          ownerId: OWNER,
          wrappedKey,
          joinedAt: DateTime.toDate(SEEDED),
        }),
      ]),
    ),
  );

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.resync-server.bot */
const BOT = "900";

/** @hime5 web.test.features.ingest-messages.api.resync-server.kept */
const KEPT = "700";
/** @hime5 web.test.features.ingest-messages.api.resync-server.joined */
const JOINED = "710";
/** @hime5 web.test.features.ingest-messages.api.resync-server.departed */
const DEPARTED = "720";
/** @hime5 web.test.features.ingest-messages.api.resync-server.discord */
const DISCORD = "https://discord.com/api/v10";
/** @hime5 web.test.features.ingest-messages.api.resync-server.direct-channel */
const DIRECT_CHANNEL = "990";

/** @hime5 web.test.features.ingest-messages.api.resync-server.network */
const network = setupNetwork();

/** @hime5 web.test.features.ingest-messages.api.resync-server.welcomed */
const welcomed: string[] = [];

const storedGuilds = (): Effect.Effect<
  readonly Readonly<{ id: string; name: string }>[],
  never,
  Database
> => query((db) => db.select({ id: guild.id, name: guild.name }).from(guild).orderBy(guild.id));

beforeAll(() => {
  network.enable();
  return Effect.runPromise(
    Effect.forEach([KEPT, DEPARTED], namedGuild, { concurrency: 1, discard: true }).pipe(
      withDatabase,
    ),
  );
});

beforeEach(() => {
  vi.spyOn(env.INGEST, "sendBatch").mockResolvedValue({
    metadata: { metrics: { backlogCount: 0, backlogBytes: 0 } },
  });
  network.use(
    http.get(`${DISCORD}/users/@me/guilds`, () =>
      HttpResponse.json([{ id: KEPT }, { id: JOINED }]),
    ),
    http.get(`${DISCORD}/users/@me`, () => HttpResponse.json({ id: BOT })),
    http.get(`${DISCORD}/guilds/:guildId/channels`, () => HttpResponse.json([])),
    http.get(`${DISCORD}/guilds/:guildId/threads/active`, () => HttpResponse.json({ threads: [] })),
    http.get(`${DISCORD}/guilds/:guildId`, ({ params }) =>
      HttpResponse.json({
        id: String(params["guildId"]),
        name: `renamed ${String(params["guildId"])}`,
        owner_id: OWNER,
        roles: [],
      }),
    ),
    http.get(`${DISCORD}/guilds/:guildId/members/${BOT}`, () => HttpResponse.json({ roles: [] })),
    http.get(`${DISCORD}/guilds/:guildId/audit-logs`, () =>
      HttpResponse.json({ audit_log_entries: [] }),
    ),
    http.post(`${DISCORD}/users/@me/channels`, () => HttpResponse.json({ id: DIRECT_CHANNEL })),
    http.post(`${DISCORD}/channels/${DIRECT_CHANNEL}/messages`, () => {
      welcomed.push(DIRECT_CHANNEL);
      return HttpResponse.json({ id: "1" });
    }),
  );
});

afterEach(() => {
  welcomed.length = 0;
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("a new gateway session forgets departed servers and queues a catch-up for the rest", () =>
  Effect.gen(function* resync() {
    const sendBatch = vi.spyOn(env.INGEST, "sendBatch");
    yield* resyncGuilds;

    expect(sendBatch).toHaveBeenCalledWith([
      { body: { kind: "catchUp", guildId: KEPT } },
      { body: { kind: "catchUp", guildId: JOINED } },
    ]);

    const guilds = yield* storedGuilds();

    expect(
      pipe(
        guilds,
        Array.map(({ id }) => id),
      ),
    ).toStrictEqual([KEPT]);
  }).pipe(withDatabase),
);

it.effect("a catch-up stores and welcomes a server that joined while the gateway was away", () =>
  Effect.gen(function* catchUp() {
    yield* catchUpGuild(JOINED);

    expect(welcomed).toStrictEqual([DIRECT_CHANNEL]);

    const guilds = yield* storedGuilds();

    expect(guilds).toStrictEqual([
      { id: KEPT, name: `guild ${KEPT}` },
      { id: JOINED, name: `renamed ${JOINED}` },
    ]);
  }).pipe(withDatabase),
);

it.effect("a catch-up skips a channel whose type this build does not know", () =>
  Effect.gen(function* unknownType() {
    network.use(
      http.get(`${DISCORD}/guilds/:guildId/channels`, () =>
        HttpResponse.json([
          { id: "801", type: 0, name: "general", position: 0 },
          { id: "802", type: 99, name: "future", position: 1 },
        ]),
      ),
    );
    yield* catchUpGuild(JOINED);
    const stored = yield* query((db) =>
      db.select({ id: channel.id }).from(channel).where(eq(channel.guildId, JOINED)),
    );

    expect(stored).toStrictEqual([{ id: "801" }]);
  }).pipe(withDatabase),
);
