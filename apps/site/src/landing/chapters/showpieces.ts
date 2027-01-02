import { Act, ChapterPane, Cue, ShownWith } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { gather, results, scatter } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import type { Pane } from "#/landing/frame/index.ts";

/** @hime5 site.landing.chapters.showpieces.cut-in */
const CUT_IN = story.on("scene", { from: 0.3382, to: 0.75 });
/** @hime5 site.landing.chapters.showpieces.finale */
const FINALE = story.held("why", { from: 0, to: 1 });

/** @stability experimental */
export const showpiecePane = (html: Html.H<never>): Pane =>
  Cue(ChapterPane(html.div), { during: [CUT_IN, FINALE], effect: "front" });

/** @stability experimental */
export const showpieces = (html: Html.H<never>): readonly View.Content<never>[] => [
  ShownWith(Act(html.div, scatter, { line: story.line("scene") }), "motion"),
  Act(html.div, gather, { during: CUT_IN }),
  Act(html.div, results, { during: FINALE }),
];
