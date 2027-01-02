import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { RouteBases } from "discord-api-types/v10";
import type {
  RESTPostAPIChannelMessageJSONBody,
  RESTPostAPICurrentUserCreateDMChannelJSONBody,
} from "discord-api-types/v10";
import { eq } from "drizzle-orm";
import { Array, Effect, pipe, Layer } from "effect";
import { http, HttpResponse } from "msw";
import type { PathParams } from "msw";
import { afterAll, afterEach, beforeAll, expect } from "vite-plus/test";

import { query, guild, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { syncJoinedGuild } from "./sync-guilds.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.bot */
const BOT = "900";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.owner */
const OWNER = "901";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.inviter */
const INVITER = "903";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.dm-channel */
const DM_CHANNEL = "950";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.system-channel */
const SYSTEM_CHANNEL = "811";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.other-channel */
const OTHER_CHANNEL = "812";
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.discord */
const DISCORD = RouteBases.api;
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.forbidden */
const FORBIDDEN = 403;
/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.cannot-dm */
const CANNOT_DM = 50_007;

/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.network */
const network = setupNetwork();

/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.sent */
type Sent = Readonly<{ channelId: string; content: string }>;

/** @hime5 web.test.features.ingest-messages.api.guild-welcome-server.scenario */
type Scenario = Readonly<{
  guildId: string;
  auditLog: "readable" | "forbidden";
  dm: "open" | "closed";
}>;

const outgoing = (
  record: (message: Sent) => void,
  dm: Scenario["dm"],
): ReturnType<typeof http.post>[] => [
  http.post<PathParams, RESTPostAPICurrentUserCreateDMChannelJSONBody>(
    `${DISCORD}/users/@me/channels`,
    ({ request }) =>
      Effect.runPromise(
        Effect.promise(() => request.json()).pipe(
          Effect.map(({ recipient_id }) => {
            record({ channelId: `dm:${recipient_id}`, content: "" });
            return HttpResponse.json({ id: DM_CHANNEL });
          }),
        ),
      ),
  ),
  http.post<PathParams<"channelId">, RESTPostAPIChannelMessageJSONBody>(
    `${DISCORD}/channels/:channelId/messages`,
    ({ params, request }) => {
      const channelId = String(params.channelId);
      if (channelId === DM_CHANNEL && dm === "closed") {
        return HttpResponse.json({ code: CANNOT_DM }, { status: FORBIDDEN });
      }
      return Effect.runPromise(
        Effect.promise(() => request.text()).pipe(
          Effect.map((content) => {
            record({ channelId, content });
            return HttpResponse.json({ id: "1" });
          }),
        ),
      );
    },
  ),
];

const discordWith = ({ guildId, auditLog, dm }: Scenario): Sent[] => {
  const sent: Sent[] = [];
  network.use(
    http.get(`${DISCORD}/users/@me/guilds`, () => HttpResponse.json([{ id: guildId }])),
    http.get(`${DISCORD}/users/@me`, () => HttpResponse.json({ id: BOT })),
    http.get(`${DISCORD}/guilds/:guildId/channels`, () =>
      HttpResponse.json([
        { id: OTHER_CHANNEL, type: 0, name: "general", position: 0, permission_overwrites: [] },
        { id: SYSTEM_CHANNEL, type: 0, name: "welcome", position: 1, permission_overwrites: [] },
      ]),
    ),
    http.get(`${DISCORD}/guilds/:guildId/threads/active`, () => HttpResponse.json({ threads: [] })),
    http.get(`${DISCORD}/channels/:channelId/threads/archived/public`, () =>
      HttpResponse.json({ threads: [], has_more: false }),
    ),
    http.get(`${DISCORD}/guilds/:guildId/members/:userId`, () => HttpResponse.json({ roles: [] })),
    http.get(`${DISCORD}/guilds/:guildId/audit-logs`, () => {
      if (auditLog === "forbidden") {
        return HttpResponse.json({ code: 50_013 }, { status: FORBIDDEN });
      }
      return HttpResponse.json({
        audit_log_entries: [{ target_id: BOT, user_id: INVITER, action_type: 28 }],
      });
    }),
    http.get(`${DISCORD}/guilds/:guildId`, () =>
      HttpResponse.json({
        id: guildId,
        name: "game night",
        owner_id: OWNER,
        system_channel_id: SYSTEM_CHANNEL,
        roles: [{ id: guildId, name: "@everyone", permissions: "66560" }],
      }),
    ),
    ...outgoing((message) => {
      sent.push(message);
    }, dm),
  );
  return sent;
};

const forget = (guildId: string): Effect.Effect<void, never, Database> =>
  query((db) => db.delete(guild).where(eq(guild.id, guildId))).pipe(Effect.asVoid);

beforeAll(() => {
  network.enable();
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("a joined server sends the next steps to whoever invited the bot", () =>
  Effect.gen(function* invited() {
    const sent = discordWith({ guildId: "730", auditLog: "readable", dm: "open" });
    yield* syncJoinedGuild("730");

    expect(
      pipe(
        sent,
        Array.map(({ channelId }) => channelId),
      ),
    ).toStrictEqual([`dm:${INVITER}`, DM_CHANNEL]);
    expect(
      pipe(
        sent,
        Array.map(({ content }) => content),
        Array.join(""),
      ),
    ).toContain('"url":"https://mirucord.masseater.dev/dashboard/730"');

    yield* forget("730");
  }).pipe(withDatabase),
);

it.effect(
  "without the audit log the owner is told, and a closed DM falls back to the system channel",
  () =>
    Effect.gen(function* fallback() {
      const sent = discordWith({ guildId: "740", auditLog: "forbidden", dm: "closed" });
      yield* syncJoinedGuild("740");

      expect(
        pipe(
          sent,
          Array.map(({ channelId }) => channelId),
        ),
      ).toStrictEqual([`dm:${OWNER}`, SYSTEM_CHANNEL]);

      yield* forget("740");
    }).pipe(withDatabase),
);

it.effect("a server already known is not welcomed again", () =>
  Effect.gen(function* known() {
    discordWith({ guildId: "750", auditLog: "readable", dm: "open" });
    yield* syncJoinedGuild("750");
    const sent = discordWith({ guildId: "750", auditLog: "readable", dm: "open" });
    yield* syncJoinedGuild("750");

    expect(sent).toStrictEqual([]);

    yield* forget("750");
  }).pipe(withDatabase),
);
