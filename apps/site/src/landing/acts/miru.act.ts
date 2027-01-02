import "./miru.css";
import { act, looped } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";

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
