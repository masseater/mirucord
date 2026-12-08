import type { ReactNode } from "react";

import { GuildPageLink } from "#/shared/dashboard";
import type { ManagedGuild } from "#/shared/dashboard/index.server";
import { popButtonVariants } from "#/shared/ui/pop-variants";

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
