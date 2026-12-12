import type { D1Database } from "@cloudflare/workers-types";
import { D1Client } from "@effect/sql-d1";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core";
import { DefaultServices, make } from "drizzle-orm/effect-d1";
import type { EffectSQLiteD1Database } from "drizzle-orm/effect-d1";
import { Array as Arr, Context, Effect, Layer, pipe } from "effect";

import { authRelations } from "./generated/auth.table.ts";

/** @hime5 web.shared.db.client-server.auth-database */
export const authDatabase = drizzle(env.DB, { relations: authRelations });

/** @hime5 web.shared.db.client-server.drizzle-database */
export type DrizzleDatabase = EffectSQLiteD1Database<typeof authRelations>;

/** @hime5 web.shared.db.client-server.batched */
export type Batched = Readonly<{
  toSQL: () => Readonly<{ sql: string; params: readonly unknown[] }>;
}>;

/** @hime5 web.shared.db.client-server.atomic-rows */
export type AtomicRows = Arr.NonEmptyReadonlyArray<readonly object[]>;

/** @hime5 web.shared.db.client-server.connected */
type Connected = Readonly<{
  db: DrizzleDatabase;
  atomically: (
    writes: Arr.NonEmptyReadonlyArray<Batched>,
  ) => Effect.Effect<AtomicRows, EffectDrizzleQueryError>;
}>;

export class Database extends Context.Service<Database, Connected>()(
  "web/db/client.server/Database",
) {}

/** @hime5 web.shared.db.client-server.statement-separator */
const STATEMENT_SEPARATOR = ";\n";

const queryError =
  (writes: Arr.NonEmptyReadonlyArray<Batched>) =>
  (cause: unknown): EffectDrizzleQueryError =>
    EffectDrizzleQueryError.make({
      query: pipe(
        writes,
        Arr.map((write) => write.toSQL().sql),
        Arr.join(STATEMENT_SEPARATOR),
      ),
      params: [],
      cause,
    });

const atomicallyWith =
  (client: D1Client.D1Client) =>
  (
    writes: Arr.NonEmptyReadonlyArray<Batched>,
  ): Effect.Effect<AtomicRows, EffectDrizzleQueryError> =>
    client
      .batch(
        pipe(
          writes,
          Arr.map((write) => {
            const { sql, params } = write.toSQL();
            return client.unsafe(sql, params);
          }),
        ),
      )
      .pipe(Effect.mapError(queryError(writes)));

const connectedOf = (binding: D1Database): Layer.Layer<Database> =>
  Layer.effect(
    Database,
    make({ relations: authRelations }).pipe(
      Effect.map((db): Connected => ({ db, atomically: atomicallyWith(db.$client) })),
    ),
  ).pipe(
    Layer.provide(D1Client.layer({ db: binding }).pipe(Layer.orDie)),
    Layer.provide(DefaultServices),
  );

/** @hime5 web.shared.db.client-server.database-layer */
export const databaseLayer: Layer.Layer<Database> = Layer.unwrap(
  Effect.sync(() => connectedOf(env.DB)),
);

export const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

export const query = Effect.fn("db.query")(function* query<Row>(
  run: (db: DrizzleDatabase) => Effect.Effect<Row, EffectDrizzleQueryError>,
) {
  const { db } = yield* Database;
  return yield* run(db).pipe(Effect.orDie);
});

export const atomic = Effect.fn("db.atomic")(function* atomic(
  build: (db: DrizzleDatabase) => Arr.NonEmptyReadonlyArray<Batched>,
) {
  const { db, atomically } = yield* Database;
  return yield* atomically(build(db)).pipe(Effect.orDie);
});
