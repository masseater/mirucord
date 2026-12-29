import { verbatim } from "@r_masseater/plover";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import announcement from "#/brand/announcement-light.svg";
import forum from "#/brand/forum-light.svg";

import type { Fragment } from "./fragments.ts";

/** @hime5 site.landing.acts.fragment-parts.icons */
const ICONS = { forum, announcement } as const;

const markOf = (html: Html.Tags<never>, place: Fragment["place"]): View.Content<never> => {
  const icon = (src: string): View.Content<never> =>
    html.img.class("scene-mark").attrs({ src, alt: "" });
  if (place.type === "thread" || place.kind === "text") {
    return html.span.children(verbatim("#"));
  }
  return icon(ICONS[place.kind]);
};

/** @stability experimental */
export const placeOf = (html: Html.Tags<never>, place: Fragment["place"]): View.Content<never> => {
  const mark = markOf(html, place);
  const name = html.span.children(verbatim(place.name));
  const pill = html.span.class("scene-place");
  if (place.type === "thread") {
    const parent = html.span.class("scene-parent").children(verbatim(`· ${place.parent}`));
    return pill.children(mark, name, parent);
  }
  return pill.children(mark, name);
};

/** @hime5 site.landing.acts.fragment-parts.colors */
const COLORS = {
  pinkDeep: "var(--ds-tone-pinkDeep)",
  success: "var(--ds-success)",
  skyDeep: "var(--ds-tone-skyDeep)",
  butterDeep: "var(--ds-tone-butterDeep)",
} as const;

/** @stability experimental */
export const memberName = (
  html: Html.Tags<never>,
  { name, tone }: Fragment["member"],
): View.Content<never> =>
  html.span.style({ color: COLORS[tone], fontWeight: "700" }).children(verbatim(name));
