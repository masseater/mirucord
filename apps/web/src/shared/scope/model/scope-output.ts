import { Schema } from "effect";

import { CONSENTS, INGEST_STATUSES } from "#/shared/scope/model/ingest-status";

export const IngestOutput = Schema.Literals(INGEST_STATUSES).annotate({
  description:
    "Only empty means no messages in Discord. Otherwise not everything is stored yet, so say so instead of reporting no messages",
});

export const ConsentOutput = Schema.Literals(CONSENTS).annotate({
  description: "Nothing is stored before the admin allows it, so notConsented returns nothing",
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
