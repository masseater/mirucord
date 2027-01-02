import "./miru.css";
import { act, scrolled } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";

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
