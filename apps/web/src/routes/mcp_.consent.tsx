import { createFileRoute } from "@tanstack/react-router";

import { ConsentPage, validateConsentSearch } from "#/mcp-consent";

/** @hime5 web.app.routes.mcp-consent.route */
export const Route = createFileRoute("/mcp_/consent")({
  validateSearch: validateConsentSearch,
  component: ConsentPage,
});
