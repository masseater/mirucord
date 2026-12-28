import { Command, Router } from "effect/ui";

import { SiteRoute } from "#/routes.ts";

/**
 * @hime5 site.action.to-dashboard.to-dashboard
 * @stability experimental
 */
export const toDashboard = Router.push(SiteRoute, SiteRoute.Dashboard({})).pipe(Command.asNoop);
