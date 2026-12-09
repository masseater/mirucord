import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/shared/config";
import { Panel } from "#/shared/ui/panel";

/** @hime5 web.shared.dashboard.ui.readable-guild-section.title */
const TITLE = `${MASCOT_NAME}がさがせるサーバー`;

export const ReadableGuildSection = ({
  children,
}: Readonly<{ children: ReactNode }>): ReactNode => (
  <Panel>
    <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
    {children}
  </Panel>
);
