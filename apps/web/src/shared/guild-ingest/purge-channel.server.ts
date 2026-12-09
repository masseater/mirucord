import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { channel, db } from "#/shared/db/index.server";
import { isPastRetention } from "#/shared/guild-ingest/bot-access";
import { accessOf } from "#/shared/guild-ingest/bot-access.server";
import type { ConsentScope } from "#/shared/guild-ingest/consent-scope";
import { forgetChannelMessages } from "#/shared/guild-ingest/message-rows.server";
import type { ChannelRef } from "#/shared/guild-ingest/message-rows.server";
import { guildStore } from "#/shared/guild-message/index.server";

/** @hime5 web.shared.guild-ingest.purge-channel-server.cleared */
const CLEARED = Option.getOrNull(Option.none<string>());

export const purgeChannel = (ref: ChannelRef): Effect.Effect<void> =>
  forgetChannelMessages(ref).pipe(
    Effect.andThen(
      Effect.promise(() =>
        db
          .update(channel)
          .set({ newestMessageId: CLEARED, oldestMessageId: CLEARED, backfill: "pending" })
          .where(eq(channel.id, ref.channelId)),
      ),
    ),
    Effect.asVoid,
  );

export const purgeOutOfScope = ({
  guildId,
  scope,
}: Readonly<{ guildId: string; scope: ConsentScope }>): Effect.Effect<void> =>
  Effect.all(
    {
      stored: Effect.promise(() => guildStore(guildId).channels()),
      channels: Effect.promise(() =>
        db
          .select({
            id: channel.id,
            newest: channel.newestMessageId,
            botAccess: channel.botAccess,
            hiddenAt: channel.hiddenAt,
          })
          .from(channel)
          .where(eq(channel.guildId, guildId)),
      ),
      now: DateTime.now,
    },
    { concurrency: "unbounded" },
  ).pipe(
    Effect.map(({ stored, channels, now }) => {
      const withMessages = new Set(stored);
      return pipe(
        channels,
        Array.filter(
          (row) => Option.isSome(Option.fromNullOr(row.newest)) || withMessages.has(row.id),
        ),
        Array.filter((row) => scope.status === "awaiting" || isPastRetention(accessOf(row), now)),
        Array.map(({ id }) => id),
      );
    }),
    Effect.flatMap((outOfScope) =>
      Effect.forEach(outOfScope, (channelId) => purgeChannel({ guildId, channelId }), {
        concurrency: 1,
        discard: true,
      }),
    ),
  );
