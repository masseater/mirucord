import { cn } from "@r_masseater/masseater-utils/ui/cn";
import type { ReactNode } from "react";

import { IconLine } from "#/shared/ui/icon-line";

/** @hime5 web.features.dashboard.overview.ui.next-steps.next-step.step-state */
export type StepState = "done" | "todo" | "awaiting" | "invite";

const BADGE = {
  done: "bg-mint text-ink",
  todo: "bg-grape text-dc-bright",
  awaiting: "bg-grape text-dc-bright",
  invite: "bg-grape text-dc-bright",
} as const satisfies Record<StepState, string>;

/** @hime5 web.features.dashboard.overview.ui.next-steps.next-step.done */
const DONE = "済み";

export const NextStep = ({
  order,
  title,
  state,
  children,
}: Readonly<{
  order: number;
  title: string;
  state: StepState;
  children: ReactNode;
}>): ReactNode => (
  <li className="flex gap-3">
    <span
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full text-sm font-black",
        BADGE[state],
      )}
    >
      {order}
    </span>
    <div className="flex min-w-0 grow flex-col gap-2">
      <p className="text-dc-bright font-bold">{title}</p>
      {state === "done" && (
        <IconLine icon="done" tone="success" size="sm">
          {DONE}
        </IconLine>
      )}
      {state !== "done" && children}
    </div>
  </li>
);
