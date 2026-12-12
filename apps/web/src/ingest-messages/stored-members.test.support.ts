import { runInDurableObject } from "cloudflare:test";
import { Array, DateTime, Effect, pipe, Schema } from "effect";

import { createGuildKey } from "#/crypto/index.server";
import { query, guild, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

/** @hime5 web.test.features.ingest-messages.api.stored-members-support.owner */
const OWNER = "901";
/** @hime5 web.test.features.ingest-messages.api.stored-members-support.seeded-at */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

/** @hime5 web.test.features.ingest-messages.api.stored-members-support.stored-row-schema */
const StoredRowSchema = Schema.Struct({
  userId: Schema.String,
  roles: Schema.String.pipe(Schema.Array, Schema.fromJsonString),
  joinedAt: Schema.NullOr(Schema.Finite),
  leftAt: Schema.NullOr(Schema.Finite),
});

export type StoredRow = typeof StoredRowSchema.Type;

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(StoredRowSchema));

/** @hime5 web.test.features.ingest-messages.api.stored-members-support.select-members */
const SELECT_MEMBERS = "SELECT userId, roles, joinedAt, leftAt FROM member";

/** @hime5 web.test.features.ingest-messages.api.stored-members-support.seeded-guild */
export type SeededGuild = Readonly<{ id: string; noticeChannelId: string | null }>;

export const seedMemberGuild = ({
  id,
  noticeChannelId,
}: SeededGuild): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seed() {
    const wrappedKey = yield* createGuildKey;
    yield* query((db) =>
      db.insert(guild).values({ id, name: id, ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
    );
    if (noticeChannelId !== null) {
      yield* query((db) =>
        db
          .insert(ingestConsent)
          .values({ guildId: id, grantedBy: OWNER, grantedAt: SEEDED_AT, noticeChannelId }),
      );
    }
  });

export const storedMembers = ({
  guildId,
  includeLeft,
}: Readonly<{ guildId: string; includeLeft: boolean }>): Effect.Effect<readonly StoredRow[]> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(guildId), (_store, state) =>
      state.storage.sql.exec(SELECT_MEMBERS).toArray(),
    ),
  ).pipe(
    Effect.flatMap(decodeRows),
    Effect.orDie,
    Effect.map((rows) =>
      pipe(
        rows,
        Array.filter(({ leftAt }) => includeLeft || leftAt === null),
      ),
    ),
  );
