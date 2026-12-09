import { Array, Match } from "effect";
import type { ReactNode } from "react";

import { FeedbackLine, GuildItems, ReadableGuildSection, fixable } from "#/dashboard/core";
import type { GuildListing } from "#/dashboard/core/index.server";

import { ReadableGuildRow } from "./readable-guild-row.tsx";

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
