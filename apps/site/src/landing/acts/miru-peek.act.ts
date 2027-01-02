import "./miru.css";
import { act, scrolled } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";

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
