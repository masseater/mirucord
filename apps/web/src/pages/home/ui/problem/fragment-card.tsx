import { cn } from "@r_masseater/masseater-utils/ui/cn";
import type { ReactNode } from "react";

import type { Member } from "#/pages/home/ui/common/members";

export const FragmentCard = ({
  member,
  text,
  className,
}: Readonly<{ member: Member; text: string; className: string }>): ReactNode => (
  <li
    className={cn(
      "bg-dc-sidebar border-dc-line grid gap-1 rounded-lg border px-3 py-2 text-sm",
      className,
    )}
  >
    <span className={cn("font-bold", member.tone)}>{member.name}</span>
    <span className="text-dc-text">{text}</span>
  </li>
);
