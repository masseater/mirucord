import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { CATEGORIES } from "#/features/home/client/sidebar-categories";
import { SidebarGroup } from "#/features/home/client/sidebar-group";

/** @hime5 web.features.home.client.channel-sidebar.server */
const SERVER = "みんなのサーバー";
/** @hime5 web.features.home.client.channel-sidebar.label */
const LABEL = "チャンネル";

export const ChannelSidebar = (): ReactNode => (
  <nav
    aria-label={LABEL}
    className="ch-sidebar bg-dc-sidebar sticky hidden w-60 shrink-0 flex-col rounded-tl-lg md:flex"
  >
    <p className="text-dc-bright border-dc-rail flex h-12 shrink-0 items-center border-b px-4 font-bold">
      {SERVER}
    </p>
    <div className="ch-groups grid content-start gap-3 overflow-y-auto px-2 py-3">
      {pipe(
        CATEGORIES,
        Array.map((category) => <SidebarGroup key={category.name} category={category} />),
      )}
    </div>
  </nav>
);
