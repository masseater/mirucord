import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { Effect, Option } from "effect";

import { discordUserIdOf, getAuth } from "#/auth/index.server";
import { MCP_URL } from "#/config";
import type { Database } from "#/db/index.server";
import { runTraced } from "#/observability/index.server";

import { buildServer } from "./mcp-tools.server.ts";

/** @hime5 web.app.server.mcp-server.forbidden */
const FORBIDDEN = 403;
const notLinked = (): Response =>
  new Response("This account is not linked to Discord", { status: FORBIDDEN });

const linkedDiscordUser = (
  userId: Option.Option<string>,
): Effect.Effect<Option.Option<string>, never, Database> =>
  Option.match(userId, {
    onNone: () => Effect.succeedNone,
    onSome: discordUserIdOf,
  });

const respond = (request: Request, discordUserId: Option.Option<string>): Effect.Effect<Response> =>
  Option.match(discordUserId, {
    onNone: () => Effect.succeed(notLinked()),
    onSome: (linked) =>
      Effect.promise(() => createMcpHandler(() => buildServer(linked)).fetch(request)),
  });

export const serveMcp = (request: Request): Promise<Response> =>
  requireMcpAuth(
    getAuth(),
    (authorized, claims) =>
      Option.fromNullishOr(claims.sub).pipe(
        linkedDiscordUser,
        Effect.flatMap((discordUserId) => respond(authorized, discordUserId)),
        runTraced,
      ),
    { resource: MCP_URL },
  )(request);
