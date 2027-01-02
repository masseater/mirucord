import type { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "@modelcontextprotocol/server";

export const answerMcp =
  (serverOf: (discordUserId: string) => McpServer) =>
  (discordUserId: string, request: Request): Promise<Response> =>
    createMcpHandler(() => serverOf(discordUserId)).fetch(request);
