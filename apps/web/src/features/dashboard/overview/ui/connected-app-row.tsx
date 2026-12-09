import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";
import type { ReactNode } from "react";

import { ConnectedAppDates } from "#/features/dashboard/overview/ui/connected-app-dates";
import type { ConnectedApp } from "#/shared/auth/index.server";
import { disconnectConnectedApp, useReturnToDashboard } from "#/shared/dashboard";
import { IconLine } from "#/shared/ui/icon-line";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.overview.ui.connected-app-row.disconnect */
const DISCONNECT = "接続を解除";
/** @hime5 web.features.dashboard.overview.ui.connected-app-row.failed */
const FAILED = "解除できませんでした";

export const ConnectedAppRow = ({ app }: Readonly<{ app: ConnectedApp }>): ReactNode => {
  const returnToDashboard = useReturnToDashboard();
  const { mutate, status } = useMutation({
    mutationFn: disconnectConnectedApp,
    onSuccess: () => returnToDashboard("stay"),
  });
  const disconnect = useCallback(() => {
    mutate(app.clientId);
  }, [app.clientId, mutate]);
  return (
    <li className="border-dc-line flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3">
      <span className="grow font-bold">{app.name}</span>
      {status === "error" && (
        <IconLine icon="alert" role="alert" tone="strong" size="xs">
          {FAILED}
        </IconLine>
      )}
      <PopButton tone="danger" size="sm" disabled={status === "pending"} onClick={disconnect}>
        {DISCONNECT}
        <span className="sr-only">{`（${app.name}）`}</span>
      </PopButton>
      <ConnectedAppDates app={app} />
    </li>
  );
};
