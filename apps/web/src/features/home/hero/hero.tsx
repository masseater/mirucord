import type { ReactNode } from "react";

import { AnswerWindow } from "#/features/home/hero/answer-window";
import { ChannelWelcome } from "#/features/home/hero/channel-welcome";
import { ChatLog } from "#/features/home/hero/chat-log";
import { ChannelSection, TOP_CHANNEL } from "#/shared/chat-scene";

/** @hime5 web.features.home.hero.hero.date */
const DATE = "2024年8月12日";

export const Hero = (): ReactNode => (
  <ChannelSection channel={TOP_CHANNEL}>
    <ChannelWelcome />
    <div className="text-dc-muted mx-4 mt-6 mb-2 flex items-center gap-2 text-xs font-bold">
      <hr className="border-dc-line grow" />
      {DATE}
      <hr className="border-dc-line grow" />
    </div>
    <div className="xl:grid xl:grid-cols-2 xl:items-center">
      <ChatLog />
      <AnswerWindow />
    </div>
  </ChannelSection>
);
