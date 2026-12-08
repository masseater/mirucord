import { createFileRoute } from "@tanstack/react-router";

import { TermsPage } from "#/features/legal";
import { SERVICE_NAME } from "#/shared/config";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: `利用規約 | ${SERVICE_NAME}` }] }),
  component: TermsPage,
});
