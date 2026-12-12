import { Array, Effect, Option, pipe } from "effect";

import type { Database } from "#/db/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { SCOPE_OF_CONSENT, guildIngestOf } from "#/guild-ingest";
import type { GuildIngest } from "#/guild-ingest";
import { guildStore } from "#/guild-message/index.server";
import type { ConsentDetail } from "#/scope";
import { loadConsentDetail } from "#/scope/index.server";

import { managedGuild } from "./managed-guild.server.ts";
import type { GuildMembership } from "./managed-guild.server.ts";
import { loadChannels } from "./settings-channels.server.ts";
import type { SettingsCategory, SettingsChannel } from "./settings-channels.server.ts";

/** @hime5 web.shared.dashboard.guild-settings-server.consented-channels */
export type ConsentedChannels = Readonly<{
  categories: readonly SettingsCategory[];
  channels: readonly SettingsChannel[];
  consent: ConsentDetail;
}>;

/** @hime5 web.shared.dashboard.guild-settings-server.guild-settings */
export type GuildSettings = Readonly<{
  id: string;
  name: string;
  categories: readonly SettingsCategory[];
  channels: readonly SettingsChannel[];
  consent: ConsentDetail;
  ingest: GuildIngest;
  storedMessages: number;
}>;

const countMessages = (guildId: string): Effect.Effect<number> =>
  Effect.promise(() => guildStore(guildId).count());

export const loadConsentedChannels = (
  guildId: string,
): Effect.Effect<ConsentedChannels, never, Database> =>
  loadConsentDetail(guildId).pipe(
    Effect.flatMap((consent) =>
      loadChannels({ guildId, scope: SCOPE_OF_CONSENT[consent.status] }).pipe(
        Effect.map((listed) => ({ ...listed, consent })),
      ),
    ),
  );

export const guildSettings = (
  membership: GuildMembership,
): Effect.Effect<Option.Option<GuildSettings>, DiscordRequestError, Database> =>
  managedGuild(membership).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeedNone,
        onSome: ({ name }) =>
          Effect.all(
            {
              consented: loadConsentedChannels(membership.guildId),
              storedMessages: countMessages(membership.guildId),
            },
            { concurrency: "unbounded" },
          ).pipe(
            Effect.map(({ consented, storedMessages }) => {
              const channelIngest = pipe(
                consented.channels,
                Array.map(({ ingest }) => ingest),
              );
              return Option.some({
                ...consented,
                ingest: guildIngestOf(consented.consent.status, channelIngest),
                storedMessages,
                id: membership.guildId,
                name,
              });
            }),
          ),
      }),
    ),
  );

export type { SettingsCategory, SettingsChannel } from "./settings-channels.server.ts";
