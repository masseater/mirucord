import { and, eq } from "drizzle-orm";
import { Effect, Option } from "effect";

import { query, guild, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { findMember, keepWhereMember } from "#/discord/index.server";
import type { DiscordRequestError } from "#/discord/index.server";

import { CONSENT } from "./ingest-status.ts";
import type { Consent } from "./ingest-status.ts";

/** @hime5 web.shared.scope.api.scope-server.readable-guild */
export type ReadableGuild = Readonly<{
  guildId: string;
  name: string;
  icon: string | null;
  consent: Consent;
}>;

export const isConsented = ({ consent }: ReadableGuild): boolean => consent === CONSENT.consented;

const consentOf = (granted: string | null): Consent =>
  Option.match(Option.fromNullOr(granted), {
    onNone: () => CONSENT.notConsented,
    onSome: () => CONSENT.consented,
  });

export const readableGuilds = (
  discordUserId: string,
): Effect.Effect<readonly ReadableGuild[], DiscordRequestError, Database> =>
  query((db) =>
    db
      .select({
        guildId: guild.id,
        name: guild.name,
        icon: guild.icon,
        granted: ingestConsent.guildId,
      })
      .from(guild)
      .leftJoin(
        ingestConsent,
        and(eq(ingestConsent.guildId, guild.id), eq(ingestConsent.state, "granted")),
      ),
  ).pipe(
    Effect.flatMap((rows) =>
      keepWhereMember(rows, ({ granted, ...stored }) => {
        const readable: ReadableGuild = { ...stored, consent: consentOf(granted) };
        return findMember(stored.guildId, discordUserId).pipe(Effect.map(Option.as(readable)));
      }),
    ),
  );
