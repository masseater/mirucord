import { verbatim } from "@r_masseater/plover";
import { Badge, ChatPost, Grid, ShownWith, Stack, Surface, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";

import type { SettingsChannel } from "#/contract/index.ts";
import type { Fragment } from "#/landing/acts/index.ts";
import { CAPTIONS, FRAGMENTS } from "#/landing/acts/index.ts";
import { AuthorName, ChannelIcon, linesOf } from "#/landing/chat/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

const labelOf = (place: Fragment["place"]): string => {
  if (place.type === "thread") {
    return `${place.name} · ${place.parent}`;
  }
  return place.name;
};

const kindOf = (place: Fragment["place"]): SettingsChannel["kind"] => {
  if (place.type === "thread") {
    return "text";
  }
  return place.kind;
};

const cardOf =
  (html: Drawing<never>) =>
  ({ place, member, text }: Fragment): Shown<never> => {
    const icon = ChannelIcon(html, { kind: kindOf(place), spot: "badge" });
    const label = html.span.children(verbatim(labelOf(place)));
    const badge = Badge(html.span, { tone: "accent", shape: "tag" });
    return ChatPost(html.li).children(
      html.span.children(badge.children(icon, label)),
      AuthorName(html, member),
      Text(html.span, { size: "sm" }).children(verbatim(text)),
    );
  };

const captionOf =
  (html: Drawing<never>) =>
  (lines: readonly string[]): Shown<never> =>
    Surface(Text(html.p, { size: "xl", display: true, bold: true }), {
      tone: "rail",
      flat: true,
      gap: "none",
    }).children(...linesOf(html, lines));

/** @stability experimental */
export const scattered = (html: Drawing<never>): Shown<never> => {
  const cards = pipe(FRAGMENTS, Arr.map(cardOf(html)));
  const captions = pipe(CAPTIONS, Arr.map(captionOf(html)));
  return ShownWith(Stack(html.div, { gap: "md", padding: "md" }), "still").children(
    Grid(html.ul, { columns: 4, gap: "sm" }).children(...cards),
    ...captions,
  );
};
