import { createFileRoute } from "@tanstack/react-router";

import { PrivacyPage } from "#/features/legal";
import { SERVICE_NAME } from "#/shared/config";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: `プライバシーポリシー | ${SERVICE_NAME}` }] }),
  component: PrivacyPage,
});
