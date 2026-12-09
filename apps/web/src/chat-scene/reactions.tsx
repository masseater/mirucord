import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Array, Match, pipe } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.shared.chat-scene.message.reactions.reaction */
export type Reaction = Readonly<{ emoji: string; count: number; by: "me" | "others" }>;

/** @hime5 web.shared.chat-scene.message.reactions.mine */
const MINE = "、自分も押した";
/** @hime5 web.shared.chat-scene.message.reactions.mine-mark */
const MINE_MARK = "✓";

const reactionLabel = (item: Reaction): string =>
  Match.value(item.by).pipe(
    Match.when("me", () => `${item.emoji} ${item.count}件${MINE}`),
    Match.when("others", () => `${item.emoji} ${item.count}件`),
    Match.exhaustive,
  );

export const Reactions = ({
  items,
  className,
}: Readonly<{ items: readonly Reaction[]; className?: string }>): ReactNode => (
  <ul className={cn("mt-1 flex flex-wrap gap-1", className)}>
    {pipe(
      items,
      Array.map((item) => (
        <li
          key={item.emoji}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-sm",
            item.by === "me" && "bg-grape/25 border-lavender-deep",
            item.by === "others" && "bg-dc-sidebar border-transparent",
          )}
        >
          <span className="sr-only">{reactionLabel(item)}</span>
          <span aria-hidden="true">{item.emoji}</span>
          <span aria-hidden="true" className="text-dc-text text-xs font-bold">
            {item.count}
          </span>
          {item.by === "me" && (
            <span aria-hidden="true" className="text-dc-bright text-xs font-bold">
              {MINE_MARK}
            </span>
          )}
        </li>
      )),
    )}
  </ul>
);
