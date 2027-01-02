import { verbatim } from "@r_masseater/plover";
import {
  Act,
  ChatIndent,
  ChatLine,
  ChatMessage,
  Cue,
  Highlight,
  Image,
  Text,
} from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import star from "#/brand/star-photo.svg";
import { finding, passing } from "#/landing/acts/index.ts";
import { story } from "#/landing/channels.ts";
import { Message, messageBox, paragraphs, Reactions } from "#/landing/chat/index.ts";
import { MEMBERS } from "#/landing/members.ts";

import { MEMORY_ID } from "./memory.ts";

/** @hime5 site.landing.chapters.camp-talk.photo */
const PHOTO = { src: star, alt: verbatim("キャンプ場で撮った星空の写真"), width: 320, height: 180 };
/** @hime5 site.landing.chapters.camp-talk.vow */
const VOW = "次こそカレー焦がさないって誓う";
/** @hime5 site.landing.chapters.camp-talk.camp-time */
const CAMP_TIME = "22:05";
/** @hime5 site.landing.chapters.camp-talk.looks */
const LOOKS = {
  sky: story.held("top", { from: 0, to: 0.31 }),
  camp: story.held("top", { from: 0.31, to: 0.62 }),
  vow: story.held("top", { from: 0.62, to: 0.85 }),
};

const looked = (
  html: Html.H<never>,
  during: (typeof LOOKS)["sky"],
): Readonly<{ box: ReturnType<typeof messageBox>; miru: View.Content<never> }> => ({
  box: Cue(messageBox(html), { during, effect: "flash", tone: "highlight" }),
  miru: Act(html.div, passing, { during }),
});

const sky = (html: Html.H<never>): View.Content<never> => {
  const { box, miru } = looked(html, LOOKS.sky);
  return Message(html, { author: MEMBERS.yui, time: "22:02", box }, [
    ...paragraphs(html, ["今日の星空やばかったね"]),
    Image(html, PHOTO),
    ...Reactions(html, [
      { emoji: "⭐", count: "4", mine: true },
      { emoji: "🥹", count: "2" },
    ]),
    miru,
  ]);
};

const camp = (html: Html.H<never>): readonly View.Content<never>[] => {
  const { box, miru } = looked(html, LOOKS.camp);
  const mention = Highlight(html.span, { tone: "primary", strong: true }).children(
    verbatim(`@${MEMBERS.yui.name}`),
  );
  return [
    Message(html, { author: MEMBERS.kenta, time: CAMP_TIME, box }, [
      ...paragraphs(html, ["来年もぜったいキャンプ行こう"]),
      miru,
    ]),
    ChatLine(html.div).children(
      html.span.children(verbatim(CAMP_TIME)),
      html.p.children(mention, verbatim(" 次は川の近くがいい")),
    ),
    ChatIndent(html.div).children(...Reactions(html, [{ emoji: "🙌", count: "3" }])),
  ];
};

const vow = (html: Html.H<never>): View.Content<never> => {
  const box = ChatMessage(html.div, { tone: "highlight" }).attr("id", MEMORY_ID);
  const edited = Text(html.span, { size: "xs", tone: "muted" }).children(verbatim(" (編集済)"));
  return Message(html, { author: MEMBERS.tanaka, time: "22:14", box }, [
    html.p.children(verbatim(VOW), edited),
    Act(html.div, finding, { during: LOOKS.vow }),
  ]);
};

const burnt = (html: Html.H<never>): View.Content<never> =>
  Message(
    html,
    { author: MEMBERS.miho, time: "22:15", reply: { author: MEMBERS.tanaka, text: VOW } },
    [
      ...paragraphs(html, ["焦げたのもおいしかったよ笑"]),
      ...Reactions(html, [
        { emoji: "😂", count: "3" },
        { emoji: "🍛", count: "2", mine: true },
      ]),
    ],
  );

/** @stability experimental */
export const campTalk = (html: Html.H<never>): View.Content<never> =>
  html.div.children(sky(html), ...camp(html), vow(html), burnt(html));
