import { Array, DateTime, Effect, Option, pipe } from "effect";

import type { Database } from "#/db/index.server";
import type { DiscordMessage } from "#/discord/index.server";
import { channelMessagesSince, deleteMessages } from "#/guild-ingest/index.server";
import type { ChannelRef } from "#/guild-ingest/index.server";

import { idsOf, isFullPage } from "./message-page.server.ts";

const oldestTimestamp = (page: readonly DiscordMessage[]): Option.Option<DateTime.DateTime> =>
  Array.match(page, {
    onEmpty: () => Option.none(),
    onNonEmpty: (nonEmpty) => {
      const timestamps = pipe(
        nonEmpty,
        Array.map(({ timestamp }) => timestamp),
      );
      return Option.some(Array.min(timestamps, DateTime.Order));
    },
  });

export const removeDeleted = ({
  ref,
  latest,
}: Readonly<{
  ref: ChannelRef;
  latest: readonly DiscordMessage[];
}>): Effect.Effect<void, never, Database> => {
  const since = Option.some(latest).pipe(
    Option.filter(isFullPage),
    Option.flatMap(oldestTimestamp),
  );
  const present = new Set(idsOf(latest));
  return channelMessagesSince({ ...ref, since }).pipe(
    Effect.map((stored) =>
      pipe(
        stored,
        Array.filter((id) => !present.has(id)),
      ),
    ),
    Effect.flatMap((gone) => deleteMessages({ guildId: ref.guildId, ids: gone })),
  );
};
