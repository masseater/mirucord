import { createFileRoute } from "@tanstack/react-router";

import { SelfHostPage } from "#/features/guide";
import { SERVICE_NAME } from "#/shared/config";

/** @hime5 web.app.routes.self-host.route */
export const Route = createFileRoute("/self-host")({
  head: () => ({ meta: [{ title: `セルフホスト | ${SERVICE_NAME}` }] }),
  component: SelfHostPage,
});
