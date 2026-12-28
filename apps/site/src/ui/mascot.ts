import { verbatim } from "@r_masseater/plover";
import { Image } from "@r_masseater/plover/ui";

import mascot from "#/brand/mascot.webp";

import type { Drawing, Shown } from "./view.ts";

/** @hime5 site.ui.mascot.decorative */
const DECORATIVE = verbatim("");

/** @stability experimental */
export const Mascot = <Msg>(html: Drawing<Msg>, { size }: Readonly<{ size: number }>): Shown<Msg> =>
  Image(html, {
    src: mascot,
    alt: DECORATIVE,
    width: size,
    height: size,
    priority: "high",
  });
