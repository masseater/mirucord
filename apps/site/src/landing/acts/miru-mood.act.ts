import "./miru.css";
import { act, looped } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";
import proud from "#/brand/proud-miru.webp";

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
