import { createFileRoute } from "@tanstack/react-router";

import { SERVICE_NAME } from "#/config";
import { TechPage } from "#/guide";

/** @hime5 web.app.routes.tech.route */
export const Route = createFileRoute("/tech")({
  head: () => ({ meta: [{ title: `技術の話 | ${SERVICE_NAME}` }] }),
  component: TechPage,
});
