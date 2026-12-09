import { Array, Match } from "effect";
import type { ReactNode } from "react";

import { LinkConnectionsButton } from "#/dashboard/core";
import type { PublicConnection } from "#/discord/index.server";

import { LinkedAccountChooser } from "./linked-account-chooser.tsx";
import { LinkedAccountList } from "./linked-account-list.tsx";
import type { LinkedAccounts } from "./linked-account-store.server.ts";
import { WithdrawLinkedAccounts } from "./withdraw-linked-accounts.tsx";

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
