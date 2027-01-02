import { Effect } from "effect";

import { guildStore } from "#/guild-message/index.server";

export const forgetGuildMessages = (guildId: string): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).clear());
