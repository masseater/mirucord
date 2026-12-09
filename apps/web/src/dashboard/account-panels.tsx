import type { ReactNode } from "react";

import type { ConnectedApp } from "#/auth/index.server";

import { LinkedAccountPanel } from "./linked-accounts/index.ts";
import { AccountPanel, ConnectedAppPanel } from "./overview/index.ts";

export const AccountPanels = ({
  apps,
  name,
}: Readonly<{ apps: readonly ConnectedApp[]; name: string }>): ReactNode => (
  <>
    <ConnectedAppPanel apps={apps} />
    <LinkedAccountPanel />
    <AccountPanel name={name} />
  </>
);
