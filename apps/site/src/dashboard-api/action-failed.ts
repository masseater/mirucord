import { Schema } from "effect";

const taggedError = Schema.TaggedError;

/** @stability experimental */
export class ActionFailed extends taggedError<ActionFailed, { readonly brand: unique symbol }>()(
  "ActionFailed",
  {},
) {}
