import { createFileRoute } from "@tanstack/react-router";

import { ConsentPage, validateConsentSearch } from "#/features/mcp-consent";

export const Route = createFileRoute("/mcp_/consent")({
  validateSearch: validateConsentSearch,
  component: ConsentPage,
});
