import { ButtonLink, Cluster, Grid } from "@r_masseater/plover/ui";
import { Array as Arr, Match, pipe } from "effect";
import type { Html } from "effect/ui/html";

import { feedbackLine, outdated } from "#/action/index.ts";
import type { GuildListing, ManagedGuild } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { Panel } from "#/ui/index.ts";

import { managedCard, readableCard } from "./guild-card.ts";
import { messages } from "./messages.ts";

const { text } = messages;

/** @stability experimental */
export const managedGuildPanel = (
  html: Html.H<never>,
  guilds: readonly ManagedGuild[],
  inviteUrl: string,
): Drawn<never> => {
  const cards = pipe(guilds, Arr.map(managedCard(html)));
  const grid = Grid(html.div, { gap: "md", columns: 2 }).children(...cards);
  const invite = ButtonLink(html, { href: inviteUrl, external: true, variant: "outline" }).children(
    text("invite"),
  );
  return Panel(html, text("managed"), [
    ...Arr.filter([grid], () => Arr.isReadonlyArrayNonEmpty(cards)),
    Cluster(html.div).children(invite),
  ]);
};

/** @stability experimental */
export const readableGuildPanels = (
  html: Html.H<never>,
  listing: GuildListing,
): readonly Drawn<never>[] =>
  Match.value(listing).pipe(
    Match.discriminatorsExhaustive("status")({
      unavailable: () => {
        const line = feedbackLine(
          html,
          outdated(() => text("readableFailed")),
        );
        return [Panel<never, never>(html, text("readable"), [line])];
      },
      ready: ({ guilds }): readonly Drawn<never>[] => {
        const cards = pipe(guilds, Arr.map(readableCard(html)));
        const grid = Grid(html.div, { gap: "md", columns: 2 }).children(...cards);
        const panel = Panel(html, text("readable"), [grid]);
        return Arr.filter([panel], () => Arr.isReadonlyArrayNonEmpty(cards));
      },
    }),
  );
