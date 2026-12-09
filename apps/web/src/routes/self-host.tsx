import { createFileRoute } from "@tanstack/react-router";

import { SERVICE_NAME } from "#/config";
import { SelfHostPage } from "#/guide";

/** @hime5 web.app.routes.self-host.route */
export const Route = createFileRoute("/self-host")({
  head: () => ({ meta: [{ title: `セルフホスト | ${SERVICE_NAME}` }] }),
  component: SelfHostPage,
});
