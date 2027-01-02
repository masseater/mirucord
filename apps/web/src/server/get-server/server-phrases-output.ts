import { Schema } from "effect";

import { PHRASE_KINDS } from "#/guild-message/index.server";

/** @hime5 web.features.get-server.model.server-phrases-output.server-phrase */
const ServerPhrase = Schema.Struct({
  kind: Schema.Literals(PHRASE_KINDS),
  phrase: Schema.String,
  uses: Schema.Int,
  people: Schema.Int,
  lastUsedAt: Schema.String,
  channels: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  examples: Schema.String.pipe(Schema.Array, Schema.Array).annotate({
    description: "Each with the message before it",
  }),
  note: Schema.NullOr(Schema.String).annotate({
    description: "AI-written line on how this server uses it",
  }),
});

/** @hime5 web.features.get-server.model.server-phrases-output.list-server-phrases-output */
export const ListServerPhrasesOutput = Schema.Struct({
  days: Schema.Int,
  phrases: Schema.Array(ServerPhrase).annotate({
    description:
      "The server's own greetings, reactions and in-jokes, not news. Common words are left out",
  }),
});
