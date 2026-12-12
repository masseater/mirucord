import { inArray } from "drizzle-orm";
import { Array, Effect } from "effect";

import { query } from "#/db/index.server";
import type { Database, channel, message } from "#/db/index.server";

/** @hime5 web.shared.guild-ingest.id-chunks-server.id-chunk */
const ID_CHUNK = 50;

export const inIdChunks = <Row>({
  ids,
  run,
}: Readonly<{
  ids: readonly string[];
  run: (chunk: readonly string[]) => Effect.Effect<Row, never, Database>;
}>): Effect.Effect<readonly Row[], never, Database> =>
  Effect.forEach(Array.chunksOf(ids, ID_CHUNK), run, { concurrency: 1 });

export const deleteByIds = ({
  table,
  ids,
}: Readonly<{
  table: typeof channel | typeof message;
  ids: readonly string[];
}>): Effect.Effect<readonly unknown[], never, Database> =>
  inIdChunks({
    ids,
    run: (chunk) => query((db) => db.delete(table).where(inArray(table.id, [...chunk]))),
  });

export const deleteAlong = ({
  table,
  ids,
  forget,
}: Readonly<{
  table: typeof channel | typeof message;
  ids: readonly string[];
  forget: Effect.Effect<void, never, Database>;
}>): Effect.Effect<void, never, Database> =>
  Effect.all([forget, deleteByIds({ table, ids })], { concurrency: 1, discard: true });
