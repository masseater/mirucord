import type { McpServer } from "@modelcontextprotocol/server";

import { serverWith } from "#/mcp";
import { toolCaller } from "#/mcp/index.test.support";
import type { CallTool } from "#/mcp/index.test.support";

import { USER } from "./scenario.test.support.ts";

export const userToolCaller = (
  registrations: readonly ((discordUserId: string) => (server: McpServer) => void)[],
): CallTool => toolCaller(() => serverWith(registrations)(USER));
