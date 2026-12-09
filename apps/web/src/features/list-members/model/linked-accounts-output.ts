import { Schema } from "effect";

import { ConsentOutput } from "#/shared/scope";

/** @hime5 web.features.list-members.model.linked-accounts-output.linked-account */
const LinkedAccount = Schema.Struct({
  type: Schema.String,
  name: Schema.String,
  verified: Schema.Boolean.annotate({ description: "Discord checked they own it" }),
  publishedAt: Schema.String,
});

/** @hime5 web.features.list-members.model.linked-accounts-output.linked-person */
const LinkedPerson = Schema.Struct({
  userId: Schema.String,
  accounts: Schema.Array(LinkedAccount),
});

/** @hime5 web.features.list-members.model.linked-accounts-output.list-linked-accounts-output */
export const ListLinkedAccountsOutput = Schema.Struct({
  ingest: ConsentOutput,
  people: Schema.Array(LinkedPerson).annotate({
    description: "Current members who published accounts in the dashboard",
  }),
});
