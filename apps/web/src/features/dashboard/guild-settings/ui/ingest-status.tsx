import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { groupByCategory } from "#/features/dashboard/guild-settings/model/channel-groups";
import { IngestStatusRow } from "#/features/dashboard/guild-settings/ui/ingest-status-row";
import { CategoryHeading, IngestPill, countFormat } from "#/shared/dashboard";
import type { GuildSettings } from "#/shared/dashboard/index.server";
import { Panel } from "#/shared/ui/panel";

/** @hime5 web.features.dashboard.guild-settings.ui.ingest-status.title */
const TITLE = "取り込みの状況";
/** @hime5 web.features.dashboard.guild-settings.ui.ingest-status.stored */
const STORED = "思い出";
/** @hime5 web.features.dashboard.guild-settings.ui.ingest-status.unit */
const UNIT = "件";

export const IngestStatus = ({ settings }: Readonly<{ settings: GuildSettings }>): ReactNode => (
  <Panel>
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-dc-bright font-maru text-xl font-black">{TITLE}</h2>
      <IngestPill ingest={settings.ingest} />
    </div>
    <p className="font-bold">
      {STORED} {countFormat.format(settings.storedMessages)} {UNIT}
    </p>
    {pipe(
      groupByCategory(settings, settings.channels),
      Array.map((group) => {
        const rows = pipe(
          group.channels,
          Array.map((channel) => (
            <IngestStatusRow key={channel.id} guildId={settings.id} channel={channel} />
          )),
        );
        return (
          <div key={group.id} className="flex flex-col gap-1">
            <CategoryHeading name={group.name} />
            <ul className="flex flex-col gap-1">{rows}</ul>
          </div>
        );
      }),
    )}
  </Panel>
);
