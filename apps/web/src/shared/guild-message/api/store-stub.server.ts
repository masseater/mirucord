import { env } from "cloudflare:workers";

import { OBJECT_LOCATION } from "#/shared/config";
import type { GuildArchive } from "#/shared/guild-message/api/guild-archive.server";

export const guildStore = (guildId: string): DurableObjectStub<GuildArchive> =>
  env.GUILD_ARCHIVE.getByName(guildId, OBJECT_LOCATION);
