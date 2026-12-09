import { createFileRoute } from "@tanstack/react-router";

import { TechPage } from "#/features/guide";
import { SERVICE_NAME } from "#/shared/config";

/** @hime5 web.app.routes.tech.route */
export const Route = createFileRoute("/tech")({
  head: () => ({ meta: [{ title: `技術の話 | ${SERVICE_NAME}` }] }),
  component: TechPage,
});
