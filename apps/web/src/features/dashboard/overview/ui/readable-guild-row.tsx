import type { ReactNode } from "react";

import { EraseOwnMessages } from "#/features/dashboard/overview/ui/erase-own-messages";
import { GuildIcon } from "#/shared/dashboard";
import type { ReadableGuild } from "#/shared/dashboard/dashboard.server";

export const ReadableGuildRow = ({ guild }: Readonly<{ guild: ReadableGuild }>): ReactNode => (
  <li className="border-dc-line flex flex-col gap-3 rounded-2xl border px-4 py-3">
    <div className="flex items-center gap-4">
      <GuildIcon guildId={guild.id} name={guild.name} icon={guild.icon} />
      <span className="min-w-0 font-bold break-words">{guild.name}</span>
    </div>
    <EraseOwnMessages guildId={guild.id} />
  </li>
);
