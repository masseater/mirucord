import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, pipe } from "effect";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, channel, query, guild, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";

/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.owner */
const OWNER = "901";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.awaiting */
export const AWAITING = "400";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.granted */
export const GRANTED = "500";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.other */
const OTHER = "600";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.awaiting-channel */
const AWAITING_CHANNEL = "410";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.readable */
export const READABLE = "510";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.hidden */
const HIDDEN = "520";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.other-channel */
const OTHER_CHANNEL = "610";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.caught-up */
export const CAUGHT_UP = "700";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.caught-up-channel */
export const CAUGHT_UP_CHANNEL = "710";
/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.seeded-at */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.scenario-guild */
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

/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.jobs-outside-scope */
export const JOBS_OUTSIDE_SCOPE = [
  { guildId: AWAITING, channelId: AWAITING_CHANNEL },
  { guildId: GRANTED, channelId: HIDDEN },
  { guildId: GRANTED, channelId: OTHER_CHANNEL },
  { guildId: OTHER, channelId: READABLE },
];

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

/** @hime5 web.test.shared.lib.test-support.consent-scenario-support.seed-scenario */
export const seedScenario = Effect.forEach(GUILDS, seedGuild, {
  concurrency: 1,
  discard: true,
}).pipe(Effect.andThen(seedConsents));
