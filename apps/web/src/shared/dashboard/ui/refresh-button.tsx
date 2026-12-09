import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";
import type { ReactNode } from "react";

import { useReturnToDashboard } from "#/shared/dashboard/model/use-return-to-dashboard";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.shared.dashboard.ui.refresh-button.refresh */
const REFRESH = "一覧を更新";

export const RefreshButton = (): ReactNode => {
  const returnToDashboard = useReturnToDashboard();
  const { mutate, status } = useMutation({ mutationFn: () => returnToDashboard("stay") });
  const refresh = useCallback(() => {
    mutate();
  }, [mutate]);
  return (
    <PopButton tone="secondary" size="sm" disabled={status === "pending"} onClick={refresh}>
      {REFRESH}
    </PopButton>
  );
};
