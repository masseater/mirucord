import type { ReactNode } from "react";

import { IngestPill } from "#/shared/dashboard";
import type { ManagedGuild } from "#/shared/dashboard/index.server";

export const GuildSummary = ({ guild }: Readonly<{ guild: ManagedGuild }>): ReactNode => (
  <span className="flex min-w-0 flex-col items-start gap-2">
    <span className="text-dc-bright text-lg font-black break-words">{guild.name}</span>
    <IngestPill ingest={guild.ingest} />
  </span>
);
