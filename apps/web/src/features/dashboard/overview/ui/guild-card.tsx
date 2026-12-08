import type { ReactNode } from "react";

import { GuildSummary } from "#/features/dashboard/overview/ui/guild-summary";
import { GuildIcon, GuildPageLink } from "#/shared/dashboard";
import type { ManagedGuild } from "#/shared/dashboard/index.server";

export const GuildCard = ({ guild }: Readonly<{ guild: ManagedGuild }>): ReactNode => (
  <li>
    <GuildPageLink
      guildId={guild.id}
      className="bg-dc-sidebar border-dc-line hover:bg-dc-hover flex h-full items-center gap-4 rounded-2xl border px-5 py-4 no-underline motion-safe:transition-colors"
    >
      <GuildIcon guildId={guild.id} name={guild.name} icon={guild.icon} />
      <GuildSummary guild={guild} />
    </GuildPageLink>
  </li>
);
