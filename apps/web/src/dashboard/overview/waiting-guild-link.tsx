import type { ReactNode } from "react";

import { GuildPageLink } from "#/dashboard/core";
import type { ManagedGuild } from "#/dashboard/core/index.server";
import { popButtonVariants } from "#/ui";

const consentLabel = (name: string): string => `「${name}」で同意する`;

export const WaitingGuildLink = ({ guild }: Readonly<{ guild: ManagedGuild }>): ReactNode => (
  <li>
    <GuildPageLink
      guildId={guild.id}
      className={popButtonVariants({ tone: "primary", size: "sm" })}
    >
      {consentLabel(guild.name)}
    </GuildPageLink>
  </li>
);
