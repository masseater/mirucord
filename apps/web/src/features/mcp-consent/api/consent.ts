import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { queryOptions } from "@tanstack/react-query";
import { Effect, Option, Schema } from "effect";

import { authClient } from "#/shared/auth";

/** @hime5 web.features.mcp-consent.api.consent.consent-search-schema */
const ConsentSearchSchema = Schema.Struct({ client_id: Schema.optional(Schema.String) });

/** @hime5 web.features.mcp-consent.api.consent.validate-consent-search */
export const validateConsentSearch = Schema.toStandardSchemaV1(ConsentSearchSchema);

const fetchClientName = (clientId: string): Promise<string> =>
  run(
    Effect.promise(() =>
      authClient.oauth2.publicClient({
        query: { client_id: clientId },
        fetchOptions: { throw: true },
      }),
    ).pipe(
      Effect.map(({ client_name }) =>
        Option.getOrElse(Option.fromNullishOr(client_name), () => clientId),
      ),
    ),
  );

export const clientNameQuery = (
  clientId: string,
): ReturnType<typeof queryOptions<string, Error, string, readonly ["oauth-client", string]>> =>
  queryOptions({
    queryKey: ["oauth-client", clientId] as const,
    queryFn: () => fetchClientName(clientId),
  });
