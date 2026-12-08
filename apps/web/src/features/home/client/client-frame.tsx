import type { ReactNode } from "react";

import { ChannelSidebar } from "#/features/home/client/channel-sidebar";
import { ChatColumn } from "#/features/home/client/chat-column";
import { TitleBar } from "#/features/home/client/title-bar";

export const ClientFrame = ({ children }: Readonly<{ children: ReactNode }>): ReactNode => (
  <div className="ch-scope bg-dc-rail text-dc-text min-h-dvh font-sans antialiased scheme-dark">
    <TitleBar />
    <div className="flex">
      <ChannelSidebar />
      <ChatColumn>{children}</ChatColumn>
    </div>
  </div>
);
