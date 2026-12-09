import {
  registerGetServer,
  registerListChannels,
  registerListServerPhrases,
} from "#/get-server/index.server";
import { registerListServers } from "#/list-servers/index.server";
import { serverWith } from "#/mcp";
import { registerReadMessages } from "#/read-messages/index.server";
import {
  registerFindMessages,
  registerFindSimilarMessages,
  registerSearchMessages,
} from "#/search-messages/index.server";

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
