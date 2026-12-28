import { Effect } from "effect";

import type { ConnectionKey, DoneResult, LinkedAccounts, PublishResult } from "#/contract";
import { withSignedInAccount } from "#/dashboard/core/index.server";
import type { Caller } from "#/dashboard/core/index.server";
import type { Database } from "#/db/index.server";

import {
  discardLinkedAccountsDraft,
  loadLinkedAccounts,
  publishLinkedAccounts,
  withdrawLinkedAccounts,
} from "./linked-account-store.server.ts";

const DONE: DoneResult = { status: "done" };

export const loadLinkedAccountsPage: Effect.Effect<LinkedAccounts, never, Caller | Database> =
  withSignedInAccount(loadLinkedAccounts);

export const publishFor = (
  selected: readonly ConnectionKey[],
): Effect.Effect<PublishResult, never, Caller | Database> =>
  withSignedInAccount((owner) => publishLinkedAccounts({ owner, selected }));

export const discardDraftFor: Effect.Effect<DoneResult, never, Caller | Database> =
  withSignedInAccount((owner) => discardLinkedAccountsDraft(owner).pipe(Effect.as(DONE)));

export const withdrawFor: Effect.Effect<DoneResult, never, Caller | Database> = withSignedInAccount(
  (owner) => withdrawLinkedAccounts(owner).pipe(Effect.as(DONE)),
);
