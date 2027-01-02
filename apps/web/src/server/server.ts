import { securedResponse } from "@r_masseater/workers-otel/security-headers/response";
import { Array as Arr, Effect, pipe, Record } from "effect";

import { RESPONSE_HEADERS } from "#/config";
import { baseRun, runTraced, sampledRequest } from "#/observability/index.server";
import { ingestDeliveries, resyncGuilds } from "#/server/ingest-messages/index.server";

import { route } from "./route.server.ts";

const missingIn = (headers: Headers): readonly (readonly [string, string])[] =>
  pipe(
    Record.toEntries(RESPONSE_HEADERS),
    Arr.filter(([name]) => !headers.has(name)),
  );

const unindexed = (request: Request): Effect.Effect<Response> =>
  sampledRequest(
    request,
    Effect.promise(() => securedResponse(() => runTraced(route(request)))).pipe(
      Effect.map((indexed) => {
        const response = new Response(indexed.body, indexed);
        response.headers.set("X-Robots-Tag", "noindex");
        for (const [name, value] of missingIn(response.headers)) {
          response.headers.set(name, value);
        }
        return response;
      }),
    ),
  );

export const worker: ExportedHandler = {
  fetch: (request): Promise<Response> => baseRun(unindexed(request)),
  queue: (batch): Promise<void> => runTraced(ingestDeliveries(batch.messages)),
  scheduled: (): Promise<void> => runTraced(resyncGuilds),
};
