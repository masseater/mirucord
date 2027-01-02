import { Cluster, Surface, Text, tones } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { Mascot } from "./mascot.ts";
import type { Label } from "./view.ts";

/** @hime5 site.ui.mascot-tip.size */
const SIZE = 80;

/** @stability experimental */
export const MascotTip = <Msg>(html: Html.H<Msg>, tip: Label): View.Content<Msg> =>
  Cluster(html.div, { gap: "md", align: "center", nowrap: true }).children(
    Mascot(html, { size: SIZE }),
    Surface(Text(html.p, { bold: true }), { tone: tones().secondary, padding: "md" }).children(tip),
  );
