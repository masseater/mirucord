import { Array, Effect, Option, pipe } from "effect";

import {
  FORBIDDEN,
  listActiveThreads,
  listArchivedThreads,
  listGuildChannels,
} from "#/shared/discord/index.server";
import type {
  DiscordChannel,
  DiscordGuild,
  DiscordRequestError,
} from "#/shared/discord/index.server";
import { botReader } from "#/shared/guild-ingest/bot-readable.server";
import type { BotView } from "#/shared/guild-ingest/bot-readable.server";
import { STORED_TYPES, THREAD_PARENT_TYPES } from "#/shared/guild-ingest/channel-kind";

/** @hime5 web.shared.guild-ingest.channel-listing-server.channel-listing */
export type ChannelListing = Readonly<{
  stored: readonly DiscordChannel[];
  readable: readonly string[];
  postable: readonly string[];
  archived: readonly string[];
  unlisted: readonly string[];
}>;

/** @hime5 web.shared.guild-ingest.channel-listing-server.channel-sync */
export type ChannelSync = ChannelListing & Readonly<{ discordGuild: DiscordGuild }>;

/** @hime5 web.shared.guild-ingest.channel-listing-server.archived-listing */
type ArchivedListing =
  | Readonly<{ status: "listed"; threads: readonly DiscordChannel[] }>
  | Readonly<{ status: "forbidden"; parentId: string }>;

const listArchived = (parentId: string): Effect.Effect<ArchivedListing, DiscordRequestError> =>
  listArchivedThreads(parentId).pipe(
    Effect.map((threads): ArchivedListing => ({ status: "listed", threads })),
    Effect.catchIf(
      ({ status }) => Option.contains(status, FORBIDDEN),
      () =>
        Effect.logWarning("Could not list archived threads").pipe(
          Effect.annotateLogs({ channelId: parentId }),
          Effect.as<ArchivedListing>({ status: "forbidden", parentId }),
        ),
    ),
  );

const archivedThreadsOf = (listings: readonly ArchivedListing[]): readonly DiscordChannel[] =>
  pipe(
    listings,
    Array.flatMap((listing) => {
      if (listing.status === "listed") {
        return listing.threads;
      }
      return [];
    }),
  );

const unlistedParentsOf = (listings: readonly ArchivedListing[]): readonly string[] =>
  pipe(
    listings,
    Array.flatMap((listing) => {
      if (listing.status === "forbidden") {
        return [listing.parentId];
      }
      return [];
    }),
  );

const idsOf = (channels: readonly DiscordChannel[]): readonly string[] =>
  pipe(
    channels,
    Array.map(({ id }) => id),
  );

export const listChannelsOf = (view: BotView): Effect.Effect<ChannelListing, DiscordRequestError> =>
  Effect.gen(function* listChannels() {
    const [channels, active, readableIn] = yield* Effect.all(
      [
        listGuildChannels(view.discordGuild.id),
        listActiveThreads(view.discordGuild.id),
        botReader(view),
      ],
      { concurrency: 1 },
    );
    const readableParents = readableIn(channels).readable;
    const allParents = idsOf(
      pipe(
        channels,
        Array.filter(({ type }) => THREAD_PARENT_TYPES.has(type)),
      ),
    );
    const parents = pipe(
      allParents,
      Array.filter((id) => readableParents.has(id)),
    );
    const hiddenParents = pipe(
      allParents,
      Array.filter((id) => !readableParents.has(id)),
    );
    const listings = yield* Effect.forEach(parents, listArchived, { concurrency: 1 });
    const archived = archivedThreadsOf(listings);
    const everything = [...channels, ...active, ...archived];
    const access = readableIn(everything);
    return {
      stored: pipe(
        everything,
        Array.filter(({ type }) => STORED_TYPES.has(type)),
      ),
      readable: [...access.readable],
      postable: [...access.postable],
      archived: idsOf(archived),
      unlisted: [...hiddenParents, ...unlistedParentsOf(listings)],
    };
  });
