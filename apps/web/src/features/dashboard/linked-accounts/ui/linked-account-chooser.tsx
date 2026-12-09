import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import type { LinkedChoice } from "#/features/dashboard/linked-accounts/api/linked-account-store.server";
import { connectionKeyOf } from "#/features/dashboard/linked-accounts/model/linked-account-draft";
import { useLinkedAccountForm } from "#/features/dashboard/linked-accounts/model/use-linked-account-form";
import { LinkedAccountChoiceRow } from "#/features/dashboard/linked-accounts/ui/linked-account-choice-row";
import { SERVICE_NAME } from "#/shared/config";
import { IconLine } from "#/shared/ui/icon-line";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-chooser.pick */
const PICK = `${SERVICE_NAME} で見せるものを選んでください`;
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-chooser.none */
const NONE = "Discord のプロフィールで全員に公開している連携アカウントがありません";
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-chooser.publish */
const PUBLISH = "選んだものを公開する";
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-chooser.cancel */
const CANCEL = "選ばずにやめる";
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-chooser.failed */
const FAILED = "保存できませんでした";

export const LinkedAccountChooser = ({
  choices,
}: Readonly<{ choices: readonly LinkedChoice[] }>): ReactNode => {
  const { selected, toggle, publish, discard, publishing, discarding } =
    useLinkedAccountForm(choices);
  const busy = publishing.status === "pending" || discarding.status === "pending";
  return (
    <div className="flex flex-col gap-4">
      <IconLine icon="visible" tone="muted" size="sm">
        {Array.match(choices, { onEmpty: () => NONE, onNonEmpty: () => PICK })}
      </IconLine>
      <ul className="flex flex-col gap-2">
        {pipe(
          choices,
          Array.map((choice) => (
            <LinkedAccountChoiceRow
              key={connectionKeyOf(choice)}
              choice={choice}
              checked={Array.contains(selected, connectionKeyOf(choice))}
              onToggle={toggle}
            />
          )),
        )}
      </ul>
      <div className="flex flex-wrap gap-3">
        <PopButton tone="primary" size="sm" disabled={busy} onClick={publish}>
          {PUBLISH}
        </PopButton>
        <PopButton tone="secondary" size="sm" disabled={busy} onClick={discard}>
          {CANCEL}
        </PopButton>
      </div>
      {(publishing.status === "error" || discarding.status === "error") && (
        <IconLine icon="alert" role="alert" tone="strong" size="sm">
          {FAILED}
        </IconLine>
      )}
    </div>
  );
};
