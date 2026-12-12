import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

import { accessOf } from "./bot-access.server.ts";
import { isPastRetention } from "./bot-access.ts";
import type { ConsentScope } from "./consent-scope.ts";
import { forgetChannelMessages } from "./message-rows.server.ts";
import type { ChannelRef } from "./message-rows.server.ts";

/** @hime5 web.shared.guild-ingest.purge-channel-server.cleared */
const CLEARED = Option.getOrNull(Option.none<string>());

export const purgeChannel = (ref: ChannelRef): Effect.Effect<void, never, Database> =>
  forgetChannelMessages(ref).pipe(
    Effect.andThen(
      query((db) =>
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
}: Readonly<{ guildId: string; scope: ConsentScope }>): Effect.Effect<void, never, Database> =>
  Effect.all(
    {
      stored: Effect.promise(() => guildStore(guildId).channels()),
      channels: query((db) =>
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
