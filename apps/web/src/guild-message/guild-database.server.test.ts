import { it } from "@effect/vitest";
import { runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import { Effect, Record } from "effect";
import { expect } from "vite-plus/test";

import { tracedWith } from "#/observability/index.server";

import { erasedAuthor } from "./erased-author.schema.ts";
import { GUILD_MIGRATIONS, guildDatabaseLayer, migrateGuild } from "./guild-database.server.ts";
import { guildStore } from "./store-stub.server.ts";

/** @hime5 web.test.shared.guild-message.guild-database-server.history */
const HISTORY =
  "SELECT id, hash, created_at, name, applied_at FROM __drizzle_migrations ORDER BY id";

/** @hime5 web.test.shared.guild-message.guild-database-server.authors */
const AUTHORS = "SELECT id FROM erased_author";

/** @hime5 web.test.shared.guild-message.guild-database-server.kept-author */
const KEPT_AUTHOR = "kept-author";

/** @hime5 web.test.shared.guild-message.guild-database-server.legacy-guild */
const LEGACY_GUILD = "legacy-history";

const migrateLegacy = (storage: DurableObjectStorage): readonly unknown[] => {
  const legacy = drizzle(storage);
  migrate(legacy, { migrations: { ...GUILD_MIGRATIONS } });
  legacy.insert(erasedAuthor).values({ id: KEPT_AUTHOR }).run();
  return storage.sql.exec(HISTORY).toArray();
};

const inLegacyGuild = <Result>(
  run: (storage: DurableObjectStorage) => Result | Promise<Result>,
): Effect.Effect<Result> =>
  Effect.promise(() =>
    runInDurableObject(guildStore(LEGACY_GUILD), (_store, state) => run(state.storage)),
  );

/** @hime5 web.test.shared.guild-message.guild-database-server.history-of */
const historyOf = inLegacyGuild((storage) => storage.sql.exec(HISTORY).toArray());

it.effect("keeps the history and rows that the synchronous migrator left", () =>
  Effect.gen(function* keptHistory() {
    const before = yield* inLegacyGuild((storage) =>
      storage.deleteAll().then(() => migrateLegacy(storage)),
    );
    yield* inLegacyGuild((storage) => tracedWith(guildDatabaseLayer(storage))(migrateGuild()));
    const after = yield* historyOf;
    const authors = yield* inLegacyGuild((storage) => storage.sql.exec(AUTHORS).toArray());

    expect(before).toHaveLength(Record.keys(GUILD_MIGRATIONS).length);
    expect(after).toStrictEqual(before);
    expect(authors).toStrictEqual([{ id: KEPT_AUTHOR }]);
  }),
);
