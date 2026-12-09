import { createFileRoute } from "@tanstack/react-router";

import { DASHBOARD_NAME, SERVICE_NAME } from "#/config";
import { DashboardPage, dashboardQuery, validateDashboardSearch } from "#/dashboard";

/** @hime5 web.app.routes.dashboard-index.route */
export const Route = createFileRoute("/dashboard/")({
  validateSearch: validateDashboardSearch,
  loader: ({ context }) => context.queryClient.query(dashboardQuery),
  head: () => ({ meta: [{ title: `${DASHBOARD_NAME} | ${SERVICE_NAME}` }] }),
  component: DashboardPage,
});
