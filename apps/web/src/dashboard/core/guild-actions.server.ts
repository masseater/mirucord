import { Effect, Option } from "effect";

import type { ConsentResult, ForumPosts, GuildPage, PurgeResult, RevokeResult } from "#/contract";
import type { Database } from "#/db/index.server";

import { forumPosts } from "./forum-posts.server.ts";
import { grantConsent, revokeConsent } from "./guild-consent.server.ts";
import { guildSettings } from "./guild-settings.server.ts";
import { purgePausedChannel } from "./purge-paused.server.ts";
import { withSignedInUser } from "./signed-in-account.server.ts";
import type { Caller } from "./signed-in-account.server.ts";

/** @hime5 web.shared.dashboard.dashboard-server.consent-input */
export type ConsentInput = Readonly<{
  guildId: string;
  noticeChannelId: string;
}>;

/** @hime5 web.shared.dashboard.dashboard-server.channel-target */
export type ChannelTarget = Readonly<{ guildId: string; channelId: string }>;

export const loadGuildPage = (
  guildId: string,
): Effect.Effect<GuildPage, never, Caller | Database> =>
  withSignedInUser((userId) =>
    guildSettings({ guildId, userId }).pipe(
      Effect.map(
        Option.match({
          onNone: (): GuildPage => ({ status: "notManaged" }),
          onSome: (settings): GuildPage => ({ status: "ready", settings }),
        }),
      ),
      Effect.orDie,
    ),
  );

export const consentTo = (
  input: ConsentInput,
): Effect.Effect<ConsentResult, never, Caller | Database> =>
  withSignedInUser((userId) => grantConsent({ ...input, userId }).pipe(Effect.orDie));

export const revokeFor = (guildId: string): Effect.Effect<RevokeResult, never, Caller | Database> =>
  withSignedInUser((userId) => revokeConsent({ guildId, userId }).pipe(Effect.orDie));

export const purgeFor = (
  input: ChannelTarget,
): Effect.Effect<PurgeResult, never, Caller | Database> =>
  withSignedInUser((userId) => purgePausedChannel({ ...input, userId }).pipe(Effect.orDie));

export const loadForumPosts = (
  input: ChannelTarget,
): Effect.Effect<ForumPosts, never, Caller | Database> =>
  withSignedInUser((userId) => forumPosts({ ...input, userId }).pipe(Effect.orDie));
