import type { CallToolResult } from "@modelcontextprotocol/server";
import { Array, Effect, pipe, Schema } from "effect";

import { SERVICE_NAME } from "#/shared/config";
import { errorResult, structuredResult, toolRegistration } from "#/shared/mcp";
import { runTraced } from "#/shared/observability/index.server";
import { CONSENTS } from "#/shared/scope";
import { DISCORD_UNAVAILABLE, readableGuilds } from "#/shared/scope/index.server";

/** @hime5 web.features.list-servers.api.list-servers-server.server */
const Server = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  ingest: Schema.Literals(CONSENTS).annotate({
    description: "notConsented until the admin allows storing messages; every channel reads empty",
  }),
});

/** @hime5 web.features.list-servers.api.list-servers-server.list-servers-output */
const ListServersOutput = Schema.Struct({ servers: Schema.Array(Server) });

/** @hime5 web.features.list-servers.api.list-servers-server.list-servers-tool */
const LIST_SERVERS_TOOL = {
  name: "list_servers",
  title: "List servers",
  description: `List the Discord servers you can read through ${SERVICE_NAME}.`,
  outputSchema: ListServersOutput.pipe(Schema.toStandardSchemaV1, Schema.toStandardJSONSchemaV1),
};

const listServers = (discordUserId: string) => (): Promise<CallToolResult> =>
  runTraced(
    readableGuilds(discordUserId).pipe(
      Effect.flatMap((guilds) =>
        structuredResult({
          servers: pipe(
            guilds,
            Array.map(({ guildId, name, consent }) => ({
              id: guildId,
              name,
              ingest: consent,
            })),
          ),
        } satisfies typeof ListServersOutput.Type),
      ),
      Effect.orElseSucceed(() => errorResult(DISCORD_UNAVAILABLE)),
    ),
  );

export const registerListServers = toolRegistration({ ...LIST_SERVERS_TOOL, handler: listServers });
