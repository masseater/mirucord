import { it, afterAll, afterEach, beforeAll, expect, vi } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import { ChannelType } from "discord-api-types/v10";
import { Array, Effect, pipe, DateTime, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey } from "#/crypto/index.server";
import { channel, atomic, guild, query, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { refreshIngest, refreshPendingIngest } from "#/guild-ingest/index.server";

import { ingestChannel } from "./ingest-channel.server.ts";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.awaiting */
const AWAITING = "400";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.caught-up */
const CAUGHT_UP = "700";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.caught-up-channel */
const CAUGHT_UP_CHANNEL = "710";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.granted */
const GRANTED = "500";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.awaiting-channel */
const AWAITING_CHANNEL = "410";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.hidden */
const HIDDEN = "520";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.other-channel */
const OTHER_CHANNEL = "610";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.other */
const OTHER = "600";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.readable */
const READABLE = "510";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.jobs-outside-scope */
const JOBS_OUTSIDE_SCOPE = [
  { guildId: AWAITING, channelId: AWAITING_CHANNEL },
  { guildId: GRANTED, channelId: HIDDEN },
  { guildId: GRANTED, channelId: OTHER_CHANNEL },
  { guildId: OTHER, channelId: READABLE },
];

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.scenario-guild */
type ScenarioGuild = Readonly<{
  id: string;
  consented: boolean;
  channels: readonly Readonly<{
    id: string;
    botAccess: (typeof channel.$inferSelect)["botAccess"];
    backfill?: (typeof channel.$inferSelect)["backfill"];
  }>[];
}>;

const GUILDS: readonly ScenarioGuild[] = [
  { id: AWAITING, consented: false, channels: [{ id: AWAITING_CHANNEL, botAccess: "readable" }] },
  {
    id: GRANTED,
    consented: true,
    channels: [
      { id: READABLE, botAccess: "readable" },
      { id: HIDDEN, botAccess: "hidden" },
    ],
  },
  { id: OTHER, consented: true, channels: [{ id: OTHER_CHANNEL, botAccess: "readable" }] },
  {
    id: CAUGHT_UP,
    consented: true,
    channels: [{ id: CAUGHT_UP_CHANNEL, botAccess: "readable", backfill: "done" }],
  },
];

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.owner */
const OWNER = "901";

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.seeded-at */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

const seedGuild = (seed: ScenarioGuild): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seedRows() {
    const wrappedKey = yield* createGuildKey;
    const channelRows = pipe(
      seed.channels,
      Array.map(({ id, botAccess, backfill }) => ({
        id,
        backfill,
        guildId: seed.id,
        name: `channel ${id}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [],
        botAccess,
      })),
    );
    yield* atomic((db) => [
      db.insert(guild).values({
        id: seed.id,
        name: `guild ${seed.id}`,
        ownerId: OWNER,
        wrappedKey,
        joinedAt: SEEDED_AT,
      }),
      db.insert(channel).values(channelRows),
    ]);
  });

const seedConsents = (): Effect.Effect<void, never, Database> =>
  query((db) =>
    db.insert(ingestConsent).values(
      pipe(
        GUILDS,
        Array.filter(({ consented }) => consented),
        Array.map(({ id }) => ({
          guildId: id,
          grantedBy: OWNER,
          grantedAt: SEEDED_AT,
          noticeChannelId: "0",
        })),
      ),
    ),
  ).pipe(Effect.asVoid);

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.seed-scenario */
const seedScenario = Effect.forEach(GUILDS, seedGuild, {
  concurrency: 1,
  discard: true,
}).pipe(Effect.andThen(seedConsents));

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

const queuedBy = (
  guildId: string,
  refresh: typeof refreshIngest = refreshIngest,
): Effect.Effect<readonly unknown[]> =>
  Effect.gen(function* queued() {
    const sendBatch = vi.spyOn(env.INGEST, "sendBatch");
    sendBatch.mockClear();
    yield* refresh(guildId).pipe(Effect.orDie);
    return pipe(
      sendBatch.mock.calls,
      Array.flatMap(([messages]) =>
        pipe(
          Array.fromIterable(messages),
          Array.map(({ body }) => body),
        ),
      ),
    );
  }).pipe(withDatabase);

/** @hime5 web.test.features.ingest-messages.api.consent-scope-server.network */
const network = setupNetwork();

const discordPathsDuring = <Failure>(
  work: Effect.Effect<void, Failure>,
): Effect.Effect<readonly string[], Failure> =>
  Effect.gen(function* fetched() {
    const paths: string[] = [];
    network.use(
      http.all("https://discord.com/*", ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json([]);
      }),
    );
    yield* work;
    return paths;
  });

beforeAll(() => {
  network.enable();
  return Effect.runPromise(seedScenario.pipe(withDatabase));
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("queues nothing for a server that has not consented", () =>
  Effect.gen(function* awaiting() {
    const queued = yield* queuedBy(AWAITING);

    expect(queued).toStrictEqual([]);
  }),
);

it.effect("queues only the readable channels of the consenting server", () =>
  Effect.gen(function* granted() {
    const queued = yield* queuedBy(GRANTED);

    expect(queued).toStrictEqual([{ guildId: GRANTED, channelId: READABLE }]);
  }),
);

it.effect("never fetches a channel outside consent, bot access, or its own server", () =>
  Effect.gen(function* outsideScope() {
    const paths = yield* discordPathsDuring(
      Effect.forEach(JOBS_OUTSIDE_SCOPE, ingestChannel, { concurrency: 1, discard: true }).pipe(
        withDatabase,
      ),
    );

    expect(paths).toStrictEqual([]);
  }),
);

it.effect("fetches a readable channel of a consenting server", () =>
  Effect.gen(function* inScope() {
    const paths = yield* discordPathsDuring(
      ingestChannel({ guildId: GRANTED, channelId: READABLE }).pipe(withDatabase),
    );

    expect(paths).toStrictEqual([`/api/v10/channels/${READABLE}/messages`]);
  }),
);

it.effect("leaves channels whose history is complete to the daily poll", () =>
  Effect.gen(function* pendingOnly() {
    const refreshed = yield* queuedBy(CAUGHT_UP, refreshPendingIngest);

    expect(refreshed).toStrictEqual([]);

    const polled = yield* queuedBy(CAUGHT_UP);

    expect(polled).toStrictEqual([{ guildId: CAUGHT_UP, channelId: CAUGHT_UP_CHANNEL }]);
  }),
);
