import { Effect, Schema } from "effect";

const taggedError = Schema.TaggedError;

/** @stability experimental */
export class AttemptFailed extends taggedError<AttemptFailed, { readonly brand: unique symbol }>()(
  "AttemptFailed",
  {},
) {}

/** @stability experimental */
export const attempt = <Value>(run: () => Promise<Value>): Effect.Effect<Value, AttemptFailed> =>
  Effect.tryPromise({ try: run, catch: () => AttemptFailed.make() });
