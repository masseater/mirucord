import { Schema } from "effect";

import { INGEST_STATUSES } from "./ingest-status.ts";

export const IngestOutput = Schema.Literals(INGEST_STATUSES).annotate({
  description:
    "Only empty means no messages in Discord. Otherwise not everything is stored yet, so say so instead of reporting no messages",
});

/** @hime5 web.shared.scope.model.scope-output.pending-channel-output */
export const PendingChannelOutput = Schema.Struct({
  channelId: Schema.String,
  ingest: IngestOutput,
});

/** @hime5 web.shared.scope.model.scope-output.not-fully-ingested-output */
export const NotFullyIngestedOutput = Schema.Array(PendingChannelOutput).annotate({
  description: "Searched channels not fully stored yet, so counts may be low",
});
