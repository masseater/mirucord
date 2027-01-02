import { serverWith } from "#/mcp";
import {
  registerGetServer,
  registerListChannels,
  registerListServerPhrases,
} from "#/server/get-server/index.server";
import { registerListServers } from "#/server/list-servers/index.server";
import { registerReadMessages } from "#/server/read-messages/index.server";
import {
  registerFindMessages,
  registerFindSimilarMessages,
  registerSearchMessages,
} from "#/server/search-messages/index.server";

import { RELATION_TOOLS } from "./mcp-relation-tools.server.ts";

export const buildServer = serverWith([
  ...RELATION_TOOLS,
  registerListServers,
  registerGetServer,
  registerSearchMessages,
  registerReadMessages,
  registerListChannels,
  registerListServerPhrases,
  registerFindMessages,
  registerFindSimilarMessages,
]);
