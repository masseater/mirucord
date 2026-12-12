import { and, inArray } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { Array, Effect, Function, Option, pipe, Record } from "effect";

import { guildQuery } from "./guild-database.server.ts";
import type { GuildDatabase } from "./guild-database.server.ts";
import { BOUND_LIMIT } from "./guild-message.schema.ts";

/** @hime5 web.shared.guild-message.api.bound-chunks-server.data-first-arity */
const DATA_FIRST_ARITY = 2;

export type ChunkQuery<Item, Row, Requirement> = (
  chunk: readonly Item[],
) => Effect.Effect<readonly Row[], never, Requirement>;

const inChunksDataFirst = <Item, Row, Requirement>(
  values: readonly Item[],
  query: ChunkQuery<Item, Row, Requirement>,
): Effect.Effect<readonly Row[], never, Requirement> =>
  Effect.forEach(Array.chunksOf(values, BOUND_LIMIT), query, { concurrency: 1 }).pipe(
    Effect.map(Array.flatten),
  );

export const inChunks: {
  <Item, Row, Requirement>(
    query: ChunkQuery<Item, Row, Requirement>,
  ): (values: readonly Item[]) => Effect.Effect<readonly Row[], never, Requirement>;
  <Item, Row, Requirement>(
    values: readonly Item[],
    query: ChunkQuery<Item, Row, Requirement>,
  ): Effect.Effect<readonly Row[], never, Requirement>;
} = Function.dual(DATA_FIRST_ARITY, inChunksDataFirst);

export type FoundRows<Row, Requirement> = Effect.Effect<readonly Row[], never, Requirement>;

export const firstFound = <Row, Requirement>({
  options,
  fallback,
}: Readonly<{
  options: readonly Option.Option<FoundRows<Row, Requirement>>[];
  fallback: () => FoundRows<Row, Requirement>;
}>): FoundRows<Row, Requirement> =>
  pipe(Array.getSomes(options), Array.head, Option.getOrElse(fallback));

export const inChunksOf = <Row, Requirement>({
  values,
  query,
}: Readonly<{
  values: readonly string[] | null;
  query: ChunkQuery<string, Row, Requirement>;
}>): Option.Option<FoundRows<Row, Requirement>> =>
  Option.map(Option.fromNullOr(values), (listed) => inChunks(listed, query));

/** @hime5 web.shared.guild-message.api.bound-chunks-server.no-columns */
const NO_COLUMNS = 0;
/** @hime5 web.shared.guild-message.api.bound-chunks-server.min-rows */
const MIN_ROWS = 1;

export const rowChunks = <Row extends Readonly<Record<string, unknown>>>(
  rows: readonly Row[],
): readonly (readonly Row[])[] => {
  const columns = Array.head(rows).pipe(
    Option.map((first) => Record.keys(first).length),
    Option.getOrElse(() => NO_COLUMNS),
  );
  return Array.chunksOf(rows, Math.max(MIN_ROWS, Math.floor(BOUND_LIMIT / columns)));
};

/** @hime5 web.shared.guild-message.api.bound-chunks-server.deletion */
export type Deletion = Readonly<{
  table: SQLiteTable;
  column: SQLiteColumn;
  values: readonly string[];
  only?: SQL;
}>;

export const deleteIn = ({
  table,
  column,
  values,
  only,
}: Deletion): Effect.Effect<void, never, GuildDatabase> => {
  const extra = Option.toArray(Option.fromUndefinedOr(only));
  return Effect.forEach(
    Array.chunksOf(values, BOUND_LIMIT),
    (chunk) =>
      guildQuery((db) => db.delete(table).where(and(inArray(column, [...chunk]), ...extra))),
    { concurrency: 1, discard: true },
  );
};
