import { Schema } from "effect";

import { MessageOutput } from "#/shared/guild-message/index.server";
import { NotFullyIngestedOutput } from "#/shared/scope";

export const FindMessagesOutput = Schema.Struct({
  total: Schema.Int,
  messages: Schema.Array(MessageOutput),
  notFullyIngested: NotFullyIngestedOutput,
});
