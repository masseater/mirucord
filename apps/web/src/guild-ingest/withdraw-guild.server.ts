import { eq } from "drizzle-orm";
import { Effect, Schema } from "effect";

import { channel, query, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

import { enqueueWithdrawal } from "./enqueue-withdrawal.server.ts";
import { purgeChannel } from "./purge-channel.server.ts";

const taggedError = Schema.TaggedError;

class GuildDataRemainsError extends taggedError<
  GuildDataRemainsError,
  { readonly brand: unique symbol }
>()("GuildDataRemainsError", {
  guildId: Schema.String,
  remaining: Schema.Finite,
}) {}

/** @hime5 web.shared.guild-ingest.withdraw-guild-server.nothing-stored */
const NOTHING_STORED = 0;

const storedCount = (guildId: string): Effect.Effect<number> =>
  Effect.promise(() => guildStore(guildId).count());

const purgeGuild = (guildId: string): Effect.Effect<void, GuildDataRemainsError, Database> =>
  query((db) =>
    db.select({ id: channel.id }).from(channel).where(eq(channel.guildId, guildId)),
  ).pipe(
    Effect.flatMap((rows) =>
      Effect.forEach(rows, ({ id }) => purgeChannel({ guildId, channelId: id }), {
        concurrency: 1,
        discard: true,
      }),
    ),
    Effect.andThen(storedCount(guildId)),
    Effect.filterOrFail(
      (remaining) => remaining === NOTHING_STORED,
      (remaining) => GuildDataRemainsError.make({ guildId, remaining }),
    ),
    Effect.asVoid,
  );

export const withdrawGuild = (
  guildId: string,
): Effect.Effect<void, GuildDataRemainsError, Database> =>
  purgeGuild(guildId).pipe(
    Effect.andThen(
      query((db) => db.delete(ingestConsent).where(eq(ingestConsent.guildId, guildId))),
    ),
    Effect.andThen(purgeGuild(guildId)),
  );

const setConsentState = (
  guildId: string,
  state: "granted" | "withdrawing",
): Effect.Effect<void, never, Database> =>
  query((db) =>
    db.update(ingestConsent).set({ state }).where(eq(ingestConsent.guildId, guildId)),
  ).pipe(Effect.asVoid);

export const requestWithdrawal = (guildId: string): Effect.Effect<void, never, Database> =>
  enqueueWithdrawal(guildId).pipe(Effect.andThen(setConsentState(guildId, "withdrawing")));

export const abandonWithdrawal = (guildId: string): Effect.Effect<void, never, Database> =>
  setConsentState(guildId, "granted");

export type { GuildDataRemainsError };
