import "./miru.css";
import { verbatim } from "@r_masseater/plover";
import { act, looped, scrolled } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";
import proud from "#/brand/proud-miru.webp";

/** @hime5 site.landing.acts.miru.found */
const FOUND = "みっけ！";

/**
 * @hime5 site.landing.acts.miru.floating
 * @stability experimental
 */
export const floating = act({
  clock: looped("4 seconds"),
  stage: { width: { least: 80, most: 80 }, ratio: 1 },
  still: 0,
  view: (html) =>
    html.img.class("miru-floating").attrs({ src: mascot, alt: "", fetchpriority: "high" }),
});

/**
 * @hime5 site.landing.acts.miru.wiggling
 * @stability experimental
 */
export const wiggling = act({
  clock: looped("2.4 seconds"),
  stage: { width: { least: 28, most: 28 }, ratio: 1 },
  still: 0.5,
  view: (html) => html.img.class("miru-wiggling").attrs({ src: mascot, alt: "" }),
});

/**
 * @hime5 site.landing.acts.miru.boasting
 * @stability experimental
 */
export const boasting = act({
  clock: looped("4 seconds"),
  stage: { width: { least: 144, most: 176 }, ratio: 0.95 },
  still: 0,
  view: (html) => html.img.class("miru-boasting").attrs({ src: proud, alt: "" }),
});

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

/**
 * @hime5 site.landing.acts.miru.reading
 * @stability experimental
 */
export const reading = act({
  clock: scrolled({ screens: 1 }),
  stage: { width: { least: 260, most: 768 }, height: { least: 360, most: 640 } },
  still: 0,
  view: (html) =>
    html.div
      .class("miru-track")
      .children(html.img.class("miru-reader").attrs({ src: mascot, alt: "" })),
});

/**
 * @hime5 site.landing.acts.miru.peeking
 * @stability experimental
 */
export const peeking = act({
  clock: scrolled({ screens: 0.12 }),
  stage: { width: { least: 56, most: 56 }, ratio: 2 },
  still: 0,
  view: (html) => html.img.class("miru-peeking").attrs({ src: mascot, alt: "" }),
});
