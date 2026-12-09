import { createFileRoute } from "@tanstack/react-router";

import { SERVICE_NAME } from "#/config";
import { PrivacyPage } from "#/legal";

/** @hime5 web.app.routes.privacy.route */
export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: `プライバシーポリシー | ${SERVICE_NAME}` }] }),
  component: PrivacyPage,
});
