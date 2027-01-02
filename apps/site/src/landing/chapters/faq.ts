import { verbatim } from "@r_masseater/plover";
import {
  Act,
  Badge,
  ChatBubble,
  ChatDivider,
  Cluster,
  Cue,
  Layers,
  Stack,
  Text,
  Watched,
  watched,
} from "@r_masseater/plover/ui";
import { REPOSITORY_URL } from "@repo/shared-util-site";
import { Array as Arr, pipe } from "effect";

import { boasting, wiggling } from "#/landing/acts/index.ts";
import { ActionLinks, Message, OpeningPost, Reactions, paragraphs } from "#/landing/chat/index.ts";
import { ChapterSection } from "#/landing/frame/index.ts";
import { MIRU } from "#/landing/members.ts";
import { CopyBlock } from "#/ui/index.ts";
import type { Html, View } from "#/ui/index.ts";

import { QUESTIONS } from "./questions.ts";
import type { Question } from "./questions.ts";

/** @hime5 site.landing.chapters.faq.thinking */
const THINKING = { during: watched({ from: 0.3, to: 0.33 }), text: "ミルがさがし中…" };
/** @hime5 site.landing.chapters.faq.answering */
const ANSWERING = watched({ from: 0.34, to: 0.38 });
/** @hime5 site.landing.chapters.faq.reacting */
const REACTING = watched({ from: 0.38, to: 0.42 });
/** @hime5 site.landing.chapters.faq.heading */
const HEADING = { role: "heading", "aria-level": "3" } as const;

const answerOf = (
  html: Html.H<never>,
  { answer, copy, reactions }: Question,
): View.Content<never> => {
  const line = Text(html.p, { size: "sm", tone: "muted" });
  const thinking = Cue(Cluster(line, { gap: "sm", align: "center" }), {
    during: THINKING.during,
    effect: "fade-out",
  });
  const answered = Cue(Stack(html.div, { gap: "sm" }), { during: ANSWERING, effect: "fade-in" });
  const reacted = Cue(html.div, { during: REACTING, effect: "pop-in" });
  const mascot = Act(html.span, wiggling);
  const copies = pipe(
    copy,
    Arr.map((text) => CopyBlock(html, { key: text, props: { text } })),
  );
  const reply = html.div.pipe(Layers, Watched);
  const marks = Reactions(html, reactions);
  return reply.children(
    thinking.attr("aria-hidden", "true").children(mascot, verbatim(THINKING.text)),
    answered.children(...paragraphs(html, [answer]), ...copies, reacted.children(...marks)),
  );
};

const pairOf =
  (html: Html.H<never>) =>
  (question: Question): readonly View.Content<never>[] => {
    const { author, text, time } = question;
    return [
      Message(html, { author, time }, [html.p.attrs(HEADING).children(verbatim(text))]),
      Message(html, { author: MIRU, time, reply: { author, text } }, [answerOf(html, question)]),
    ];
  };

const closing = (html: Html.H<never>): View.Content<never> => {
  const cheer = ChatBubble(html.span).children(verbatim("えっへん！"));
  return Message(html, { author: MIRU, time: "今日 21:12" }, [
    ...paragraphs(html, ["ミルにおまかせ！"]),
    Cluster(html.div, { gap: "sm", align: "end", nowrap: true }).children(
      Act(html.div, boasting),
      cheer,
    ),
    ActionLinks(html, {
      size: "md",
      target: { href: REPOSITORY_URL, external: true },
      label: "GitHub を見る",
    }),
  ]);
};

/** @stability experimental */
export const faqChapter = (html: Html.H<never>): View.Content<never> => {
  const pairs = pipe(QUESTIONS, Arr.flatMap(pairOf(html)));
  const fresh = Badge(html.span, { tone: "news", shape: "square" }).children(verbatim("新着"));
  return ChapterSection(html, { id: "faq" }, [
    OpeningPost(html, {
      time: "今日 21:05",
      post: { guide: ["なんでも聞いてね！"], lines: ["よくある質問"] },
      figure: [],
      reactions: [],
    }),
    ChatDivider(html.div, { tone: "news", side: "end" }).children(fresh),
    ...pairs,
    closing(html),
  ]);
};
