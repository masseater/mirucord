import { Effect } from "effect";

import { withSignedInAccount } from "#/dashboard/core/index.server";
import type { SignedOut } from "#/dashboard/core/index.server";

import {
  discardLinkedAccountsDraft,
  loadLinkedAccounts,
  publishLinkedAccounts,
  withdrawLinkedAccounts,
} from "./linked-account-store.server.ts";
import type {
  ConnectionKey,
  LinkedAccounts,
  PublishResult,
} from "./linked-account-store.server.ts";

/** @hime5 web.features.dashboard.linked-accounts.api.linked-accounts-server.linked-accounts-page */
export type LinkedAccountsPage = LinkedAccounts | SignedOut;

/** @hime5 web.features.dashboard.linked-accounts.api.linked-accounts-server.done-result */
export type DoneResult = SignedOut | Readonly<{ status: "done" }>;

const DONE: DoneResult = { status: "done" };

export const loadLinkedAccountsPage: Effect.Effect<LinkedAccountsPage> =
  withSignedInAccount(loadLinkedAccounts);

export const publishFor = (
  selected: readonly ConnectionKey[],
): Effect.Effect<PublishResult | SignedOut> =>
  withSignedInAccount((owner) => publishLinkedAccounts({ owner, selected }));

export const discardDraftFor: Effect.Effect<DoneResult> = withSignedInAccount((owner) =>
  discardLinkedAccountsDraft(owner).pipe(Effect.as(DONE)),
);

export const withdrawFor: Effect.Effect<DoneResult> = withSignedInAccount((owner) =>
  withdrawLinkedAccounts(owner).pipe(Effect.as(DONE)),
);
