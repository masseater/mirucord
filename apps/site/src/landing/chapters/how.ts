import { verbatim } from "@r_masseater/plover";
import { Act, ChatFigure, Cluster, Visible, Watched, watched } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { tallChips, tallDiagram, wideChips, wideDiagram } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import { Chatter, OpeningPost } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MEMBERS, MIRU } from "#/landing/members.ts";

/** @hime5 site.landing.chapters.how.time */
const TIME = "今日 21:01";
/** @hime5 site.landing.chapters.how.label */
const LABEL = verbatim("みんなのサーバーの会話をミルが預かって AI に届ける図");
/** @hime5 site.landing.chapters.how.question */
const QUESTION = "AI に聞くと Discord の中まで見てくれるってこと？";

const diagram = (html: Html.H<never>): View.Content<never> => {
  const wide = Visible(html.div, { from: "lg" }).children(
    Act(html.div, wideDiagram),
    Act(html.div, wideChips, { during: story.held("how", { from: 0, to: 1 }) }),
  );
  const tall = Watched(Visible(html.div, { until: "lg" })).children(
    Cluster(html.div, { justify: "center" }).children(Act(html.div, tallDiagram)),
    Act(html.div, tallChips, { during: watched({ from: 0.2, to: 0.55 }) }),
  );
  return ChatFigure(html.div, { tone: "milk" })
    .attrs({ role: "img", "aria-label": LABEL })
    .children(wide, tall);
};

/** @stability experimental */
export const howChapter = (html: Html.H<never>): View.Content<never> =>
  ChapterSection(html, { id: "how" }, [
    OpeningPost(html, {
      time: TIME,
      post: { guide: ["まかせてね！"], lines: ["ミルが", "思い出をさがしてくる"] },
      figure: [diagram(html)],
      reactions: [{ emoji: "💡", count: "4" }],
    }),
    ...Chatter(html, TIME, [
      { author: MEMBERS.tanaka, text: QUESTION, reactions: [] },
      {
        author: MIRU,
        text: "そうだよ！ミルがかわりにさがして、AI にわたすの",
        reply: { author: MEMBERS.tanaka, text: QUESTION },
        reactions: [{ emoji: "👀", count: "2" }],
      },
      {
        author: MEMBERS.yui,
        text: "前からこれ欲しかった",
        reactions: [{ emoji: "🙌", count: "3", mine: true }],
      },
    ]),
  ]);
