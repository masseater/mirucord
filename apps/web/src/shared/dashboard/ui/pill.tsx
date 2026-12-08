import { cn } from "@r_masseater/masseater-utils/ui/cn";
import type { ReactNode } from "react";

export const Pill = ({
  tone,
  children,
}: Readonly<{ tone: string; children: ReactNode }>): ReactNode => (
  <span className={cn("text-ink rounded-full px-3 py-0.5 text-xs font-bold", tone)}>
    {children}
  </span>
);
