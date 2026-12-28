import { securedResponse } from "@r_masseater/workers-otel/security-headers/response";
import { Array as Arr, Effect, pipe, Record } from "effect";

import { RESPONSE_HEADERS } from "#/config";
import { ingestDeliveries, resyncGuilds } from "#/ingest-messages/index.server";
import { runSampledRequest, runTraced } from "#/observability/index.server";

import { route } from "./route.server.ts";

const missingIn = (headers: Headers): readonly (readonly [string, string])[] =>
  pipe(
    Record.toEntries(RESPONSE_HEADERS),
    Arr.filter(([name]) => !headers.has(name)),
  );

const unindexed = (request: Request): Promise<Response> =>
  runSampledRequest(
    request,
    Effect.promise(() => securedResponse(() => route(request))).pipe(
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

const worker: ExportedHandler = {
  fetch: unindexed,
  queue: (batch): Promise<void> => runTraced(ingestDeliveries(batch.messages)),
  scheduled: (): Promise<void> => runTraced(resyncGuilds),
};

export { GuildArchive } from "#/guild-message/index.server";
export { Dashboard } from "#/dashboard/index.server";
export { NeuronBudget } from "#/ai/index.server";
export { RequestCounter } from "./request-counter.server.ts";
export default worker;
