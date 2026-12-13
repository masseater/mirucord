import { it } from "@effect/vitest";
import { DateTime, Effect, Option, Layer } from "effect";
import { expect } from "vite-plus/test";

import { createGuildKey } from "#/crypto/index.server";
import { query, guild, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";
import type { IndexedMessage } from "#/guild-message/index.server";

import { eraseOwnMessages } from "./erase-own-messages.server.ts";

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.shared.dashboard.erase-own-messages-server.owner */
const OWNER = "901";
/** @hime5 web.test.shared.dashboard.erase-own-messages-server.author */
const AUTHOR = "701";
/** @hime5 web.test.shared.dashboard.erase-own-messages-server.other */
const OTHER = "702";
/** @hime5 web.test.shared.dashboard.erase-own-messages-server.channel */
const CHANNEL = "600";
/** @hime5 web.test.shared.dashboard.erase-own-messages-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");
/** @hime5 web.test.shared.dashboard.erase-own-messages-server.unbounded */
const UNBOUNDED = Option.getOrNull(Option.none<number>());

const messageBy = (id: string, authorId: string): IndexedMessage => ({
  row: {
    id,
    channelId: CHANNEL,
    authorId,
    sealed: "sealed",
    createdAt: DateTime.toEpochMillis(SEEDED),
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
  },
  tokens: [],
  phrases: { status: "pending" },
});

const writeMessages = (guildId: string, messages: readonly IndexedMessage[]): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

const seedGuild = (guildId: string): Effect.Effect<void, never, Database> => {
  const seeded = [messageBy(`${guildId}-mine`, AUTHOR), messageBy(`${guildId}-theirs`, OTHER)];
  return createGuildKey.pipe(
    Effect.flatMap((wrappedKey) =>
      query((db) =>
        db.insert(guild).values({
          id: guildId,
          name: guildId,
          ownerId: OWNER,
          wrappedKey,
          joinedAt: DateTime.toDate(SEEDED),
        }),
      ),
    ),
    Effect.andThen(writeMessages(guildId, seeded)),
  );
};

const storedIds = (guildId: string): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).idsBetween(CHANNEL, { from: UNBOUNDED, upTo: UNBOUNDED }),
  );

it.effect("removes the author's messages only from the chosen server", () =>
  Effect.gen(function* erased() {
    yield* seedGuild("810");
    yield* seedGuild("820");
    const outcome = yield* eraseOwnMessages({ guildId: "810", authorId: AUTHOR });

    expect(outcome).toStrictEqual({
      status: "erased",
    });

    const erasedGuildIds = yield* storedIds("810");

    expect(erasedGuildIds).toStrictEqual(["810-theirs"]);

    const otherGuildIds = yield* storedIds("820");

    expect(otherGuildIds).toStrictEqual(["820-mine", "820-theirs"]);
  }).pipe(withDatabase),
);

it.effect("does not store the author's messages again in that server", () =>
  Effect.gen(function* stayErased() {
    yield* seedGuild("830");
    yield* eraseOwnMessages({ guildId: "830", authorId: AUTHOR });
    yield* writeMessages("830", [messageBy("830-again", AUTHOR)]);
    const ids = yield* storedIds("830");

    expect(ids).toStrictEqual(["830-theirs"]);
  }).pipe(withDatabase),
);

it.effect("keeps the erasure after the server's messages are cleared", () =>
  Effect.gen(function* afterClear() {
    yield* seedGuild("840");
    yield* eraseOwnMessages({ guildId: "840", authorId: AUTHOR });
    yield* Effect.promise(() => guildStore("840").clear());
    yield* writeMessages("840", [messageBy("840-again", AUTHOR)]);
    const ids = yield* storedIds("840");

    expect(ids).toStrictEqual([]);
  }).pipe(withDatabase),
);

it.effect("refuses an unknown server", () =>
  Effect.gen(function* unknown() {
    const outcome = yield* eraseOwnMessages({ guildId: "850", authorId: AUTHOR });

    expect(outcome).toStrictEqual({
      status: "notFound",
    });
  }).pipe(withDatabase),
);
