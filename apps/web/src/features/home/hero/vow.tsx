import type { ReactNode } from "react";

import { MEMORY_ID } from "#/features/home/hero/memory";
import { SeekMiru } from "#/features/home/hero/seek-miru";
import { MEMBERS, memberAuthor, Message } from "#/shared/chat-scene";

/** @hime5 web.features.home.hero.vow.edited */
const EDITED = "(編集済)";

export const Vow = ({ text }: Readonly<{ text: string }>): ReactNode => (
  <Message id={MEMORY_ID} author={memberAuthor(MEMBERS.tanaka)} time="22:14" variant="highlight">
    <p>
      {text}
      <span className="text-dc-muted ml-1 text-xs">{EDITED}</span>
    </p>
    <SeekMiru kind="found" step="2" />
  </Message>
);
