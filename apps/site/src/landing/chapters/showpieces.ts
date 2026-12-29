import { Act, ChapterPane, Cue, ShownWith } from "@r_masseater/plover/ui";

import { gather, results, scatter } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import type { Pane } from "#/landing/frame/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

/** @hime5 site.landing.chapters.showpieces.cut-in */
const CUT_IN = story.on("scene", { from: 0.3382, to: 0.75 });
/** @hime5 site.landing.chapters.showpieces.finale */
const FINALE = story.held("why", { from: 0, to: 1 });

/** @stability experimental */
export const showpiecePane = (html: Drawing<never>): Pane =>
  Cue(ChapterPane(html.div), { during: [CUT_IN, FINALE], effect: "front" });

/** @stability experimental */
export const showpieces = (html: Drawing<never>): readonly Shown<never>[] => [
  ShownWith(Act(html.div, scatter, { line: story.line("scene") }), "motion"),
  Act(html.div, gather, { during: CUT_IN }),
  Act(html.div, results, { during: FINALE }),
];
