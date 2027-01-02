import { Array, Effect, pipe } from "effect";

export const unlessErased =
  <Item extends Readonly<{ kind: string }>, Requirement>(
    apply: (change: Item) => Effect.Effect<void, never, Requirement>,
  ) =>
  (changes: readonly Item[], erased: readonly string[]): Effect.Effect<void, never, Requirement> =>
    Effect.forEach(
      pipe(
        changes,
        Array.filter(
          (change) =>
            !("userId" in change) ||
            typeof change.userId !== "string" ||
            !erased.includes(change.userId),
        ),
      ),
      apply,
      { concurrency: 1, discard: true },
    );
