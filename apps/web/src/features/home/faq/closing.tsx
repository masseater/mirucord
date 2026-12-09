import type { ReactNode } from "react";

import { ProudMiru } from "#/features/home/faq/proud-miru";
import { ActionLinks, BOT, Message } from "#/shared/chat-scene";
import { MASCOT_NAME, REPOSITORY_URL } from "#/shared/config";

/** @hime5 web.features.home.faq.closing.guide */
const GUIDE = `${MASCOT_NAME}におまかせ！`;
/** @hime5 web.features.home.faq.closing.time */
const TIME = "今日 21:12";
/** @hime5 web.features.home.faq.closing.source */
const SOURCE = { href: REPOSITORY_URL, label: "GitHub を見る" };

export const Closing = (): ReactNode => (
  <Message author={BOT} time={TIME}>
    <p>{GUIDE}</p>
    <ProudMiru />
    <ActionLinks className="mt-1 flex flex-wrap gap-2" size="sm" secondary={SOURCE} />
  </Message>
);
