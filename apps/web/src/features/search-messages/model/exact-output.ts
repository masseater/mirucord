import { Schema } from "effect";

import { MessageOutput } from "#/shared/guild-message/index.server";
import { NotFullyIngestedOutput } from "#/shared/scope";

/** @hime5 web.features.search-messages.model.exact-output.find-messages-output */
export const FindMessagesOutput = Schema.Struct({
  total: Schema.Int,
  messages: Schema.Array(MessageOutput),
  notFullyIngested: NotFullyIngestedOutput,
});
