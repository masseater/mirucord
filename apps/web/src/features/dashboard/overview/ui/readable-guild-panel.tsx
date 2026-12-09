import { Array, Match } from "effect";
import type { ReactNode } from "react";

import { ReadableGuildRow } from "#/features/dashboard/overview/ui/readable-guild-row";
import { FeedbackLine, GuildItems, ReadableGuildSection, fixable } from "#/shared/dashboard";
import type { GuildListing } from "#/shared/dashboard/dashboard.server";

/** @hime5 web.features.dashboard.overview.ui.readable-guild-panel.unavailable */
const UNAVAILABLE = fixable("refresh")("サーバーを読み込めませんでした");

export const ReadableGuildPanel = ({ listing }: Readonly<{ listing: GuildListing }>): ReactNode =>
  Match.value(listing).pipe(
    Match.discriminatorsExhaustive("status")({
      unavailable: () => (
        <ReadableGuildSection>
          <FeedbackLine feedback={UNAVAILABLE} />
        </ReadableGuildSection>
      ),
      ready: ({ guilds }) =>
        Array.isReadonlyArrayNonEmpty(guilds) && (
          <ReadableGuildSection>
            <GuildItems
              guilds={guilds}
              className="grid items-start gap-3 sm:grid-cols-2"
              item={ReadableGuildRow}
            />
          </ReadableGuildSection>
        ),
    }),
  );
