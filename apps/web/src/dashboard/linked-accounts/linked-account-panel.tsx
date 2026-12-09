import { useQuery } from "@tanstack/react-query";
import { Option } from "effect";
import type { ReactNode } from "react";

import { SERVICE_NAME } from "#/config";
import { IconLine, Panel } from "#/ui";

import { LinkedAccountState } from "./linked-account-state.tsx";
import { linkedAccountsQuery } from "./linked-accounts.ts";

/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-panel.title */
const TITLE = "連携アカウントの公開";
/** @hime5 web.features.dashboard.linked-accounts.ui.linked-account-panel.intro */
const INTRO = `Discord のプロフィールで全員に公開している連携アカウントから選んだものを、${SERVICE_NAME} のどのサーバーでも見せます。読み込みに使った Discord の許可は、選び終えたら手放します。`;

export const LinkedAccountPanel = (): ReactNode => {
  const { status, data } = useQuery(linkedAccountsQuery);
  return (
    <Panel>
      <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
      <IconLine icon="visible" tone="muted" size="sm">
        {INTRO}
      </IconLine>
      <LinkedAccountState status={status} data={Option.fromUndefinedOr(data)} />
    </Panel>
  );
};
