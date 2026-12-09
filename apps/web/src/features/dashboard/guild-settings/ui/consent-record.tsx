import type { ReactNode } from "react";

import { dateFormat } from "#/shared/dashboard";
import type { ConsentDetail } from "#/shared/scope";
import { Panel } from "#/shared/ui/panel";

/** @hime5 web.features.dashboard.guild-settings.ui.consent-record.granted */
const GRANTED = "同意済み";
/** @hime5 web.features.dashboard.guild-settings.ui.consent-record.granted-at */
const GRANTED_AT = "同意した日時";
/** @hime5 web.features.dashboard.guild-settings.ui.consent-record.withdrawing */
const WITHDRAWING = "削除中";

export const ConsentRecord = ({
  consent,
}: Readonly<{ consent: Exclude<ConsentDetail, Readonly<{ status: "awaiting" }>> }>): ReactNode => {
  if (consent.status === "withdrawing") {
    return (
      <Panel accent="border-l-4 border-l-pink-deep">
        <h2 className="text-dc-bright font-maru text-xl font-black">{WITHDRAWING}</h2>
      </Panel>
    );
  }
  return (
    <Panel accent="border-l-4 border-l-mint">
      <h2 className="text-dc-bright font-maru text-xl font-black">{GRANTED}</h2>
      <dl className="grid grid-cols-2 gap-y-1 text-sm">
        <dt className="font-bold">{GRANTED_AT}</dt>
        <dd>{dateFormat.format(consent.grantedAt)}</dd>
      </dl>
    </Panel>
  );
};
