import { Schema } from "effect";

import { SignedOutSchema } from "./signed-out.ts";

/** @hime5 dashboard-contract.linked-accounts.connection-key */
export const ConnectionKeySchema = Schema.Struct({ type: Schema.String, name: Schema.String });

/** @hime5 dashboard-contract.linked-accounts.public-connection */
export const PublicConnectionSchema = Schema.Struct({
  type: Schema.String,
  name: Schema.String,
  verified: Schema.Boolean,
});

/** @hime5 dashboard-contract.linked-accounts.linked-choice */
export const LinkedChoiceSchema = Schema.Struct({
  type: Schema.String,
  name: Schema.String,
  verified: Schema.Boolean,
  published: Schema.Boolean,
});

/** @hime5 dashboard-contract.linked-accounts.linked-accounts */
export const LinkedAccountsSchema = Schema.Union([
  SignedOutSchema,
  Schema.Struct({
    status: Schema.Literal("idle"),
    published: Schema.Array(PublicConnectionSchema),
  }),
  Schema.Struct({
    status: Schema.Literal("choosing"),
    published: Schema.Array(PublicConnectionSchema),
    choices: Schema.Array(LinkedChoiceSchema),
  }),
]);

/** @hime5 dashboard-contract.linked-accounts.publish-result */
export const PublishResultSchema = Schema.Struct({
  status: Schema.Literals(["published", "expired", "signedOut"]),
});

/** @hime5 dashboard-contract.linked-accounts.done-result */
export const DoneResultSchema = Schema.Struct({ status: Schema.Literals(["done", "signedOut"]) });
