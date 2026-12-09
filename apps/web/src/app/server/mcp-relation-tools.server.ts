import {
  registerListLinkedAccounts,
  registerListMembers,
} from "#/features/list-members/index.server";
import { registerListReactions } from "#/features/list-reactions/index.server";
import { registerListVoiceSessions } from "#/features/list-voice-sessions/index.server";

/** @hime5 web.app.server.mcp-relation-tools-server.relation-tools */
export const RELATION_TOOLS = [
  registerListMembers,
  registerListVoiceSessions,
  registerListReactions,
  registerListLinkedAccounts,
];
