import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import type { ConnectedApp } from "#/auth/index.server";
import { Panel } from "#/ui";

import { ConnectedAppRow } from "./connected-app-row.tsx";

/** @hime5 web.features.dashboard.overview.ui.connected-app-panel.title */
const TITLE = "つないでいるアプリ";

export const ConnectedAppPanel = ({
  apps,
}: Readonly<{ apps: readonly ConnectedApp[] }>): ReactNode =>
  Array.isReadonlyArrayNonEmpty(apps) && (
    <Panel>
      <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
      <ul className="flex flex-col gap-3">
        {pipe(
          apps,
          Array.map((app) => <ConnectedAppRow key={app.clientId} app={app} />),
        )}
      </ul>
    </Panel>
  );
