import { Match } from "effect";
import type { ReactNode } from "react";

import { ChannelLink } from "#/features/home/client/channel-link";
import { PlainRow } from "#/features/home/client/plain-row";
import type { SidebarRow } from "#/features/home/client/sidebar-categories";
import { Mascot } from "#/shared/brand";
import { PLACES } from "#/shared/chat-scene";

export const SidebarRowView = ({ row }: Readonly<{ row: SidebarRow }>): ReactNode =>
  Match.value(row).pipe(
    Match.discriminatorsExhaustive("type")({
      link: ({ channel }) => (
        <ChannelLink href={`#${channel.id}`} name={channel.name} kind={channel.kind} tracked />
      ),
      page: ({ page }) => (
        <ChannelLink href={page.href} name={page.name} kind={page.kind} tracked={false} />
      ),
      peek: ({ id, activity }) => (
        <PlainRow place={PLACES[id]} activity={activity} peek={id} className="ch-peek">
          <Mascot className="ch-peek-miru absolute right-1 size-6" />
        </PlainRow>
      ),
      idle: ({ place, activity }) => <PlainRow place={place} activity={activity} />,
    }),
  );
