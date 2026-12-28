import { Cluster, Surface, Text, tones } from "@r_masseater/plover/ui";

import { Mascot } from "./mascot.ts";
import type { Drawing, Label, Shown } from "./view.ts";

/** @hime5 site.ui.mascot-tip.size */
const SIZE = 80;

/** @stability experimental */
export const MascotTip = <Msg>(html: Drawing<Msg>, tip: Label): Shown<Msg> =>
  Cluster(html.div, { gap: "md", align: "center", nowrap: true }).children(
    Mascot(html, { size: SIZE }),
    Surface(Text(html.p, { bold: true }), { tone: tones().secondary, padding: "md" }).children(tip),
  );
