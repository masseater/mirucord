import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { LINK_ROWS, PAGE_ROWS, rowKey } from "#/features/home/client/sidebar-categories";
import { SidebarItem } from "#/features/home/client/sidebar-item";

export const ChannelItems = ({ className }: Readonly<{ className: string }>): ReactNode => (
  <ul className={cn("gap-0.5", className)}>
    {pipe(
      [...LINK_ROWS, ...PAGE_ROWS],
      Array.map((row) => <SidebarItem key={rowKey(row)} row={row} />),
    )}
  </ul>
);
