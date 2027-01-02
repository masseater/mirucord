import { FREE_GUILD_LIMIT } from "@repo/shared-util-site";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Array, Config, ConfigProvider, Effect, Option, pipe } from "effect";

import { query, guild, listGuildIds } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { getBotUserId, leaveGuild, listBotGuilds } from "#/discord/index.server";
import type { DiscordRequestError } from "#/discord/index.server";

import { forgetGuildMessages } from "./forget-guild-messages.server.ts";

export const logDiscordFailure = (status: Option.Option<number>): Effect.Effect<void> =>
  Effect.logWarning("Discord request failed").pipe(
    Effect.annotateLogs({ status: Option.getOrElse(status, () => "network") }),
  );

export const guildLimit: Effect.Effect<number> = Config.Int("MAX_GUILDS")
  .pipe(Config.withDefault(FREE_GUILD_LIMIT))
  .parse(ConfigProvider.fromUnknown(env))
  .pipe(Effect.orDie);

const admitGuilds = (
  current: readonly string[],
  stored: readonly string[],
): Effect.Effect<readonly string[]> =>
  guildLimit.pipe(
    Effect.map((limit) => {
      const kept = pipe(
        current,
        Array.filter((id) => stored.includes(id)),
      );
      const fresh = pipe(
        current,
        Array.filter((id) => !stored.includes(id)),
      );
      return [...kept, ...Array.take(fresh, limit - kept.length)];
    }),
  );

const leaveOverLimit = (rejected: readonly string[]): Effect.Effect<void> =>
  Effect.forEach(
    rejected,
    (guildId) =>
      leaveGuild(guildId).pipe(
        Effect.andThen(Effect.logWarning("Left a server over the guild limit")),
        Effect.catchTag("DiscordRequestError", ({ status }) => logDiscordFailure(status)),
        Effect.annotateLogs({ guildId }),
      ),
    { concurrency: 1, discard: true },
  );

export const forgetGuild = (guildId: string): Effect.Effect<void, never, Database> =>
  forgetGuildMessages(guildId).pipe(
    Effect.andThen(query((db) => db.delete(guild).where(eq(guild.id, guildId)))),
  );

const removeDepartedGuilds = (
  current: readonly string[],
  stored: readonly string[],
): Effect.Effect<void, never, Database> =>
  Effect.forEach(
    pipe(
      stored,
      Array.filter((id) => !current.includes(id)),
    ),
    forgetGuild,
    { concurrency: 1, discard: true },
  );

/** @hime5 web.shared.guild-ingest.guild-membership-server.membership */
export type Membership = Readonly<{
  botUserId: string;
  admitted: readonly string[];
  fresh: readonly string[];
  known: readonly string[];
}>;

export const reconcileMembership: Effect.Effect<Membership, DiscordRequestError, Database> =
  Effect.gen(function* reconcileMembership() {
    const { botGuilds, stored, botUserId } = yield* Effect.all(
      { botGuilds: listBotGuilds, stored: listGuildIds, botUserId: getBotUserId },
      { concurrency: "unbounded" },
    );
    const current = pipe(
      botGuilds,
      Array.map(({ id }) => id),
    );
    const admitted = yield* admitGuilds(current, stored);
    yield* leaveOverLimit(
      pipe(
        current,
        Array.filter((id) => !admitted.includes(id)),
      ),
    );
    yield* removeDepartedGuilds(admitted, stored);
    return {
      botUserId,
      admitted,
      fresh: pipe(
        admitted,
        Array.filter((id) => !stored.includes(id)),
      ),
      known: pipe(
        admitted,
        Array.filter((id) => stored.includes(id)),
      ),
    };
  });
