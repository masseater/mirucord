import type { ReactNode } from "react";

import { LinkedAccountPanel } from "#/features/dashboard/linked-accounts";
import { AccountPanel, ConnectedAppPanel } from "#/features/dashboard/overview";
import type { ConnectedApp } from "#/shared/auth/index.server";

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
