import type { ReactNode } from "react";

import { ChatHeader } from "#/features/home/client/chat-header";
import { Composer } from "#/features/home/client/composer";
import { MobileChannels } from "#/features/home/client/mobile-channels";
import { SERVICE_NAME } from "#/shared/config";
import { Footer } from "#/shared/ui/footer";

/** @hime5 web.features.home.client.chat-column.notice */
const NOTICE = `Discord は Discord Inc. の商標です。${SERVICE_NAME} は Discord Inc. とは関係ありません。`;

export const ChatColumn = ({ children }: Readonly<{ children: ReactNode }>): ReactNode => (
  <div className="bg-dc-chat flex min-w-0 grow flex-col">
    <MobileChannels />
    <ChatHeader />
    <main className="grow">{children}</main>
    <Composer />
    <Footer layout="chat">
      <span>{NOTICE}</span>
    </Footer>
  </div>
);
