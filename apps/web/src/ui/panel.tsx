import { cn } from "@r_masseater/masseater-utils/ui/cn";
import type { ReactNode } from "react";

export const Panel = ({
  accent,
  children,
}: Readonly<{ accent?: string; children: ReactNode }>): ReactNode => (
  <section
    className={cn(
      "bg-dc-sidebar border-dc-line flex flex-col gap-4 rounded-2xl border p-6",
      accent,
    )}
  >
    {children}
  </section>
);
