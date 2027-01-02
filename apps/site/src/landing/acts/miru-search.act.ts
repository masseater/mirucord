import "./miru.css";
import { verbatim } from "@r_masseater/plover";
import { act, scrolled } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";

/** @hime5 site.landing.acts.miru.found */
const FOUND = "みっけ！";

/**
 * @hime5 site.landing.acts.miru.passing
 * @stability experimental
 */
export const passing = act({
  clock: scrolled({ screens: 0.31 }),
  stage: { width: { least: 280, most: 1200 }, height: { least: 60, most: 420 } },
  still: 0,
  view: (html) => html.img.class("miru-passing").attrs({ src: mascot, alt: "" }),
});

/**
 * @hime5 site.landing.acts.miru.finding
 * @stability experimental
 */
export const finding = act({
  clock: scrolled({ screens: 0.23 }),
  stage: { width: { least: 280, most: 1200 }, height: { least: 60, most: 140 } },
  still: 1,
  view: (html) =>
    html.div
      .class("miru-finding")
      .children(
        html.span.class("miru-shout").children(verbatim(FOUND)),
        html.img.class("miru-seeker").attrs({ src: mascot, alt: "" }),
      ),
});
