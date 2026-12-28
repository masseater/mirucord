import { Effect, Option, Schema } from "effect";
import { Command, UiSchema } from "effect/ui";

import { authClient } from "#/auth/index.ts";
import { attempt } from "#/ui/index.ts";

/**
 * @hime5 site.mcp-consent.consent-message.consent-message
 * @stability experimental
 */
export const ConsentMessage = UiSchema.TaggedEnum({
  FoundName: { name: Schema.Option(Schema.String) },
  Allowed: {},
  Denied: {},
  Answered: {},
  Failed: {},
});

/** @hime5 site.mcp-consent.consent-message.throwing */
const THROWING = { throw: true } as const;

/**
 * @hime5 site.mcp-consent.consent-message.find-client-name
 * @stability experimental
 */
export const FindClientName = Command.make(
  "mcp-consent/FindClientName",
  { args: { clientId: Schema.String } },
  ({ clientId }) =>
    attempt(() =>
      authClient.oauth2.publicClient({
        query: { client_id: clientId },
        fetchOptions: THROWING,
      }),
    ).pipe(
      Effect.map(({ client_name }) => Option.fromNullishOr(client_name)),
      Effect.orElseSucceed(() => Option.none<string>()),
      Effect.map((name) => ConsentMessage.FoundName({ name })),
    ),
);

/**
 * @hime5 site.mcp-consent.consent-message.answer-consent
 * @stability experimental
 */
export const AnswerConsent = Command.make(
  "mcp-consent/AnswerConsent",
  { args: { accept: Schema.Boolean } },
  ({ accept }) =>
    attempt(() => authClient.oauth2.consent({ accept, fetchOptions: THROWING })).pipe(
      Effect.match({
        onSuccess: () => ConsentMessage.Answered(),
        onFailure: () => ConsentMessage.Failed(),
      }),
    ),
);
