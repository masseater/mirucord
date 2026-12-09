import type { MutationStatus } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { IconLine } from "#/shared/ui/icon-line";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.mcp-consent.ui.consent-actions.scope */
const SCOPE = "あなたが Discord で読めるチャンネルのメッセージを読みます";
/** @hime5 web.features.mcp-consent.ui.consent-actions.allow */
const ALLOW = "つなぐ";
/** @hime5 web.features.mcp-consent.ui.consent-actions.deny */
const DENY = "やめる";
/** @hime5 web.features.mcp-consent.ui.consent-actions.failed */
const FAILED = "つなげませんでした";

export const ConsentActions = ({
  status,
  onAllow,
  onDeny,
}: Readonly<{
  status: MutationStatus;
  onAllow: () => void;
  onDeny: () => void;
}>): ReactNode => {
  const locked = status === "pending" || status === "success";
  return (
    <>
      <IconLine icon="visible" tone="muted">
        {SCOPE}
      </IconLine>
      <div className="flex flex-wrap gap-4">
        <PopButton tone="primary" disabled={locked} onClick={onAllow}>
          {ALLOW}
        </PopButton>
        <PopButton tone="danger" disabled={locked} onClick={onDeny}>
          {DENY}
        </PopButton>
      </div>
      {status === "error" && (
        <IconLine icon="alert" role="alert" tone="strong">
          {FAILED}
        </IconLine>
      )}
    </>
  );
};
