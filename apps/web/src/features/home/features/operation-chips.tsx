import { cn } from "@r_masseater/masseater-utils/ui/cn";
import { Array, pipe } from "effect";
import type { ReactNode } from "react";

/** @hime5 web.features.home.features.operation-chips.operations */
const OPERATIONS = [
  { label: "検索", allowed: true },
  { label: "閲覧", allowed: true },
  { label: "投稿", allowed: false },
  { label: "削除", allowed: false },
  { label: "編集", allowed: false },
] as const;

export const OperationChips = (): ReactNode => (
  <ul className="flex flex-wrap gap-2 text-sm font-bold">
    {pipe(
      OPERATIONS,
      Array.map((operation) => (
        <li
          key={operation.label}
          className={cn(
            "rounded-sm px-3 py-1",
            operation.allowed && "bg-dc-active text-dc-bright",
            !operation.allowed && "text-dc-muted line-through",
          )}
        >
          {operation.label}
        </li>
      )),
    )}
  </ul>
);
