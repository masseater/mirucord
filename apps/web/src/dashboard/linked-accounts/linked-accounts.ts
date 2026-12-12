import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { Schema } from "effect";

import type { SignedOut } from "#/dashboard/core/index.server";
import { runTraced } from "#/observability/index.server";

import type { PublishResult } from "./linked-account-store.server.ts";
import {
  discardDraftFor,
  loadLinkedAccountsPage,
  publishFor,
  withdrawFor,
} from "./linked-accounts.server.ts";
import type { DoneResult } from "./linked-accounts.server.ts";

/** @hime5 web.features.dashboard.linked-accounts.api.linked-accounts.connection-key-schema */
const ConnectionKeySchema = Schema.Struct({ type: Schema.String, name: Schema.String });

/** @hime5 web.features.dashboard.linked-accounts.api.linked-accounts.publish-input */
const PublishInput = Schema.Struct({ selected: Schema.Array(ConnectionKeySchema) });

const getLinkedAccounts = createServerFn({ method: "GET" }).handler(() =>
  runTraced(loadLinkedAccountsPage),
);

const postPublish = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(PublishInput))
  .handler(({ data }) => runTraced(publishFor(data.selected)));

const postDiscardDraft = createServerFn({ method: "POST" }).handler(() =>
  runTraced(discardDraftFor),
);

const postWithdraw = createServerFn({ method: "POST" }).handler(() => runTraced(withdrawFor));

/** @hime5 web.features.dashboard.linked-accounts.api.linked-accounts.linked-accounts-query */
export const linkedAccountsQuery = queryOptions({
  queryKey: ["dashboard", "linked-accounts"],
  queryFn: () => getLinkedAccounts(),
});

export const publishChosenAccounts = (
  selected: typeof PublishInput.Type.selected,
): Promise<PublishResult | SignedOut> => postPublish({ data: { selected } });

export const discardChoosing = (): Promise<DoneResult> => postDiscardDraft();

export const withdrawPublishedAccounts = (): Promise<DoneResult> => postWithdraw();
