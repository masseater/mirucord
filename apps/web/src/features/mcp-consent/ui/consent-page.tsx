import { useSearch } from "@tanstack/react-router";
import { Option } from "effect";
import type { ReactNode } from "react";

import { ConsentForm } from "#/features/mcp-consent/ui/consent-form";
import { ConsentMissing } from "#/features/mcp-consent/ui/consent-missing";

export const ConsentPage = (): ReactNode => {
  const { client_id: clientId } = useSearch({ from: "/mcp_/consent" });
  return Option.match(Option.fromUndefinedOr(clientId), {
    onNone: () => <ConsentMissing />,
    onSome: (id) => <ConsentForm clientId={id} />,
  });
};
