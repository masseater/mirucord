import { Array, Effect, Option, pipe } from "effect";

import { managedGuild } from "#/shared/dashboard/managed-guild.server";
import type { GuildMembership } from "#/shared/dashboard/managed-guild.server";
import { loadChannels } from "#/shared/dashboard/settings-channels.server";
import type {
  SettingsCategory,
  SettingsChannel,
} from "#/shared/dashboard/settings-channels.server";
import type { DiscordRequestError } from "#/shared/discord/index.server";
import { SCOPE_OF_CONSENT, guildIngestOf } from "#/shared/guild-ingest";
import type { GuildIngest } from "#/shared/guild-ingest";
import { guildStore } from "#/shared/guild-message/index.server";
import type { ConsentDetail } from "#/shared/scope/index";
import { loadConsentDetail } from "#/shared/scope/index.server";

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

export const loadConsentedChannels = (guildId: string): Effect.Effect<ConsentedChannels> =>
  loadConsentDetail(guildId).pipe(
    Effect.flatMap((consent) =>
      loadChannels({ guildId, scope: SCOPE_OF_CONSENT[consent.status] }).pipe(
        Effect.map((listed) => ({ ...listed, consent })),
      ),
    ),
  );

export const guildSettings = (
  membership: GuildMembership,
): Effect.Effect<Option.Option<GuildSettings>, DiscordRequestError> =>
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

export type {
  SettingsCategory,
  SettingsChannel,
} from "#/shared/dashboard/settings-channels.server";
