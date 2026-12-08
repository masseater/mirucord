import { cn } from "@r_masseater/masseater-utils/ui/cn";
import type { ReactNode } from "react";

const CHEVRON = "▸";

export const ForumChevron = ({ open }: Readonly<{ open: boolean }>): ReactNode => (
  <span aria-hidden="true" className={cn("motion-safe:transition-transform", open && "rotate-90")}>
    {CHEVRON}
  </span>
);
