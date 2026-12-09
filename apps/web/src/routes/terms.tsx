import { createFileRoute } from "@tanstack/react-router";

import { SERVICE_NAME } from "#/config";
import { TermsPage } from "#/legal";

/** @hime5 web.app.routes.terms.route */
export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: `利用規約 | ${SERVICE_NAME}` }] }),
  component: TermsPage,
});
