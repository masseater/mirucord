import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";
import type { ReactNode } from "react";

import { IconLine, PopButton } from "#/ui";

import { withdrawPublishedAccounts } from "./linked-accounts.ts";
import { useInvalidateLinkedAccounts } from "./use-linked-account-form.ts";

/** @hime5 web.features.dashboard.linked-accounts.ui.withdraw-linked-accounts.withdraw */
const WITHDRAW = "公開をやめる";
/** @hime5 web.features.dashboard.linked-accounts.ui.withdraw-linked-accounts.failed */
const FAILED = "やめられませんでした";

export const WithdrawLinkedAccounts = (): ReactNode => {
  const refresh = useInvalidateLinkedAccounts();
  const { mutate, status } = useMutation({
    mutationFn: withdrawPublishedAccounts,
    onSuccess: refresh,
  });
  const withdraw = useCallback(() => {
    mutate();
  }, [mutate]);
  return (
    <div className="flex flex-col items-start gap-2">
      <PopButton tone="danger" size="sm" disabled={status === "pending"} onClick={withdraw}>
        {WITHDRAW}
      </PopButton>
      {status === "error" && (
        <IconLine icon="alert" role="alert" tone="strong" size="sm">
          {FAILED}
        </IconLine>
      )}
    </div>
  );
};
