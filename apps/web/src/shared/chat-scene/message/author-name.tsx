import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Match } from "effect";
import type { ReactNode } from "react";

import type { Author } from "#/shared/chat-scene/message/author";
import { MASCOT_NAME } from "#/shared/config";

/** @hime5 web.shared.chat-scene.message.author-name.name */
const NAME = MASCOT_NAME;
/** @hime5 web.shared.chat-scene.message.author-name.bot-tone */
const BOT_TONE = "text-lavender-deep";

export const AuthorName = ({
  author,
  mark = "",
}: Readonly<{ author: Author; mark?: string }>): ReactNode => {
  const { name, tone } = Match.value(author).pipe(
    Match.discriminatorsExhaustive("kind")({
      bot: () => ({ name: NAME, tone: BOT_TONE }),
      member: ({ member }) => ({ name: member.name, tone: member.tone }),
    }),
  );
  return (
    <span className={cn("font-bold whitespace-nowrap", tone)}>
      {mark}
      {name}
    </span>
  );
};
