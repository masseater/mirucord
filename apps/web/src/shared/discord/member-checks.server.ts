import { Array, Effect, Function } from "effect";
import type { Option } from "effect";

/** @hime5 web.shared.discord.member-checks-server.data-first-arity */
const DATA_FIRST_ARITY = 2;

/** @hime5 web.shared.discord.member-checks-server.member-concurrency */
const MEMBER_CONCURRENCY = 4;

export const keepWhereMember: {
  <Row, Kept, Failure, Services>(
    check: (row: Row) => Effect.Effect<Option.Option<Kept>, Failure, Services>,
  ): (rows: readonly Row[]) => Effect.Effect<readonly Kept[], Failure, Services>;
  <Row, Kept, Failure, Services>(
    rows: readonly Row[],
    check: (row: Row) => Effect.Effect<Option.Option<Kept>, Failure, Services>,
  ): Effect.Effect<readonly Kept[], Failure, Services>;
} = Function.dual(
  DATA_FIRST_ARITY,
  <Row, Kept, Failure, Services>(
    rows: readonly Row[],
    check: (row: Row) => Effect.Effect<Option.Option<Kept>, Failure, Services>,
  ): Effect.Effect<readonly Kept[], Failure, Services> =>
    Effect.forEach(rows, check, { concurrency: MEMBER_CONCURRENCY }).pipe(
      Effect.map(Array.getSomes),
    ),
);
