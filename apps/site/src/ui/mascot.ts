import { verbatim } from "@r_masseater/plover";
import { Image } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import mascot from "#/brand/mascot.webp";

/** @hime5 site.ui.mascot.decorative */
const DECORATIVE = verbatim("");

/** @stability experimental */
export const Mascot = <Msg>(
  html: Html.H<Msg>,
  { size }: Readonly<{ size: number }>,
): View.Content<Msg> =>
  Image(html, {
    src: mascot,
    alt: DECORATIVE,
    width: size,
    height: size,
    priority: "high",
  });
