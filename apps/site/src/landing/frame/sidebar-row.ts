import { verbatim } from "@r_masseater/plover";
import {
  Act,
  Badge,
  Cue,
  Link,
  SidebarItem,
  SidebarLabel,
  SidebarMark,
  VisuallyHidden,
} from "@r_masseater/plover/ui";
import { Array as Arr, Match, Option, pipe } from "effect";

import type { SettingsChannel } from "#/contract/index.ts";
import { peeking } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import type { Channel } from "#/landing/channels.ts";
import { ChannelIcon } from "#/landing/chat/index.ts";
import { PLACES } from "#/landing/places.ts";
import type { Place, PlaceId } from "#/landing/places.ts";
import { Mascot } from "#/ui/index.ts";
import type { Html, View } from "#/ui/index.ts";

import type { News, Row } from "./sidebar-rows.ts";

/** @hime5 site.landing.frame.sidebar-row.seen */
const SEEN: Readonly<Record<PlaceId, number>> = {
  announce: 0.75,
  game: 0.7691,
  campPlan: 0.7882,
  recipe: 0.8073,
  hansei: 0.8264,
  kansou: 0.8455,
  photo: 0.8646,
  hitori: 0.8837,
};

/** @hime5 site.landing.frame.sidebar-row.glance */
const GLANCE = { from: 0.001, until: 0.019 } as const;
/** @hime5 site.landing.frame.sidebar-row.away */
const AWAY = { from: 0.745, to: 0.905 } as const;
/** @hime5 site.landing.frame.sidebar-row.mascot-size */
const MASCOT_SIZE = 24;
/** @hime5 site.landing.frame.sidebar-row.unread */
const UNREAD = "未読";
/** @hime5 site.landing.frame.sidebar-row.roaming */
const ROAMING = "why";

const nameOf = (
  html: Html.H<never>,
  { kind, name }: Readonly<{ kind: SettingsChannel["kind"]; name: string }>,
): readonly View.Content<never>[] => [
  ChannelIcon(html, { kind, spot: "row" }),
  SidebarLabel(html.span).children(verbatim(name)),
];

const hereOf = (html: Html.H<never>, { id }: Channel): View.Content<never> => {
  const mascot = Mascot(html, { size: MASCOT_SIZE });
  const here = Cue(SidebarMark(html.span), { during: story.reading(id), effect: "shown" });
  if (id === ROAMING) {
    const during = story.on("scene", AWAY);
    return here.children(Cue(html.span, { during, effect: "hidden" }).children(mascot));
  }
  return here.children(mascot);
};

const chapterRow = (html: Html.H<never>, channel: Channel): View.Content<never> =>
  Cue(SidebarItem(Link(html, { href: `#${channel.id}`, quiet: true })), {
    during: story.reading(channel.id),
    effect: "lit",
  }).children(...nameOf(html, channel), hereOf(html, channel));

const placeName = (html: Html.H<never>, place: Place): readonly View.Content<never>[] => {
  if (place.type === "channel") {
    return nameOf(html, place);
  }
  return [SidebarLabel(html.span).children(verbatim(place.name))];
};

const newsOf = (html: Html.H<never>, news: News): readonly View.Content<never>[] =>
  Match.value(news).pipe(
    Match.discriminatorsExhaustive("status")({
      read: () => [],
      unread: () => [VisuallyHidden(html.span).children(verbatim(UNREAD))],
      mention: ({ count }) => [
        SidebarMark(html.span)
          .attr("aria-hidden", "true")
          .children(Badge(html.span, { tone: "news" }).children(verbatim(count))),
        VisuallyHidden(html.span).children(verbatim(`メンション ${count} 件`)),
      ],
    }),
  );

const newsKind = ({ status }: News): Option.Option<"unread" | "mention"> =>
  pipe(
    status,
    Option.liftPredicate((kind) => kind !== "read"),
  );

const placeRow = (
  html: Html.H<never>,
  { place, news }: Readonly<{ place: Place; news: News }>,
): View.Content<never> => {
  const nested = place.type === "thread";
  return SidebarItem(html.span, { news: Option.getOrUndefined(newsKind(news)), nested }).children(
    ...placeName(html, place),
    ...newsOf(html, news),
  );
};

const peekRow = (
  html: Html.H<never>,
  { id, news }: Readonly<{ id: PlaceId; news: News }>,
): View.Content<never> => {
  const place = PLACES[id];
  const during = story.on("scene", { from: SEEN[id] + GLANCE.from, to: SEEN[id] + GLANCE.until });
  const row = SidebarItem(html.span, {
    news: Option.getOrUndefined(newsKind(news)),
    nested: place.type === "thread",
  });
  return Cue(row, { during, effect: "flash", tone: "highlight" }).children(
    ...placeName(html, place),
    ...newsOf(html, news),
    SidebarMark(html.span, { over: true }).children(Act(html.span, peeking, { during })),
  );
};

const rowOf =
  (html: Html.H<never>) =>
  (row: Row): View.Content<never> =>
    html.li.children(
      Match.value(row).pipe(
        Match.discriminatorsExhaustive("type")({
          chapter: ({ channel }) => chapterRow(html, channel),
          guide: ({ guide }) =>
            SidebarItem(Link(html, { href: guide.href, quiet: true })).children(
              ...nameOf(html, guide),
            ),
          peek: (found) => peekRow(html, found),
          idle: (found) => placeRow(html, found),
        }),
      ),
    );

/** @stability experimental */
export const sidebarRows = (
  html: Html.H<never>,
  rows: readonly Row[],
): readonly View.Content<never>[] => pipe(rows, Arr.map(rowOf(html)));
