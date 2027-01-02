import { hrefOf } from "@r_masseater/plover/ui";

import { SiteRoute } from "#/routes.ts";

/** @stability experimental */
export const guildHref = (guildId: string): ReturnType<typeof hrefOf<typeof SiteRoute>> =>
  hrefOf(SiteRoute, SiteRoute.Guild({ params: { guildId } }));
