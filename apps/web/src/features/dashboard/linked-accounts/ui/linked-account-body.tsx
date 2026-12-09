import { Array, Match } from "effect";
import type { ReactNode } from "react";

import type { LinkedAccounts } from "#/features/dashboard/linked-accounts/api/linked-account-store.server";
import { LinkedAccountChooser } from "#/features/dashboard/linked-accounts/ui/linked-account-chooser";
import { LinkedAccountList } from "#/features/dashboard/linked-accounts/ui/linked-account-list";
import { WithdrawLinkedAccounts } from "#/features/dashboard/linked-accounts/ui/withdraw-linked-accounts";
import { LinkConnectionsButton } from "#/shared/dashboard";
import type { PublicConnection } from "#/shared/discord/index.server";

/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-body.load */
const LOAD = "Discord から読み込む";
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-body.reload */
const RELOAD = "選び直す";

const IdleBody = ({ published }: Readonly<{ published: readonly PublicConnection[] }>): ReactNode =>
  Array.match(published, {
    onEmpty: () => <LinkConnectionsButton label={LOAD} />,
    onNonEmpty: (shown) => (
      <>
        <LinkedAccountList connections={shown} />
        <div className="flex flex-wrap gap-3">
          <LinkConnectionsButton label={RELOAD} />
          <WithdrawLinkedAccounts />
        </div>
      </>
    ),
  });

export const LinkedAccountBody = ({ linked }: Readonly<{ linked: LinkedAccounts }>): ReactNode =>
  Match.value(linked).pipe(
    Match.discriminatorsExhaustive("status")({
      idle: ({ published }) => <IdleBody published={published} />,
      choosing: ({ choices }) => <LinkedAccountChooser choices={choices} />,
    }),
  );
