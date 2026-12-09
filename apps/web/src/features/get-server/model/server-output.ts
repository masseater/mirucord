import { Schema } from "effect";

import { ChannelOutput } from "#/features/get-server/model/channels-output";
import { ListServerPhrasesOutput } from "#/features/get-server/model/server-phrases-output";

/** @hime5 web.features.get-server.model.server-output.get-server-output */
export const GetServerOutput = Schema.Struct({
  channels: Schema.Array(ChannelOutput).annotate({
    description: "The channels and threads you can read",
  }),
  ...ListServerPhrasesOutput.fields,
});
