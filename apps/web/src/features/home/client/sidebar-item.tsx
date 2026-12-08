import type { ReactNode } from "react";

import type { SidebarRow } from "#/features/home/client/sidebar-categories";
import { SidebarRowView } from "#/features/home/client/sidebar-row-view";

export const SidebarItem = ({ row }: Readonly<{ row: SidebarRow }>): ReactNode => (
  <li>
    <SidebarRowView row={row} />
  </li>
);
