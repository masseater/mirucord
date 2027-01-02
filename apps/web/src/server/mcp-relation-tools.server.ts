import {
  registerListLinkedAccounts,
  registerListMembers,
} from "#/server/list-members/index.server";
import { registerListReactions } from "#/server/list-reactions/index.server";
import { registerListVoiceSessions } from "#/server/list-voice-sessions/index.server";

/** @hime5 web.app.server.mcp-relation-tools-server.relation-tools */
export const RELATION_TOOLS = [
  registerListMembers,
  registerListVoiceSessions,
  registerListReactions,
  registerListLinkedAccounts,
];
