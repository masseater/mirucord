import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { ArrowRight, Pin } from "lucide-react";
import type { ReactNode } from "react";

import type { Author } from "#/shared/chat-scene/message/author";
import { AuthorName } from "#/shared/chat-scene/message/author-name";

/** @hime5 web.shared.chat-scene.message.system-message.kinds */
const KINDS = {
  join: { icon: ArrowRight, color: "text-dc-online" },
  pin: { icon: Pin, color: "text-dc-muted" },
} as const;

export const SystemMessage = ({
  kind,
  actor,
  text,
  time,
}: Readonly<{
  kind: keyof typeof KINDS;
  actor: Author;
  text: string;
  time: string;
}>): ReactNode => {
  const Icon = KINDS[kind].icon;
  return (
    <div className="hover:bg-dc-hover mt-2 flex items-center gap-4 py-1 pr-4 pl-4">
      <span
        aria-hidden="true"
        className={cn("flex w-10 shrink-0 justify-center", KINDS[kind].color)}
      >
        <Icon className="size-5" />
      </span>
      <p className="text-dc-muted flex flex-wrap items-center gap-x-1">
        <AuthorName author={actor} />
        <span>{text}</span>
        <span className="ml-1 text-xs">{time}</span>
      </p>
    </div>
  );
};
