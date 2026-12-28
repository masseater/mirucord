import { MASCOT_NAME } from "@repo/shared-util-site";

import { WHY_CHANNEL, MEMBERS, BOT, memberAuthor } from "#/chat-scene";
import type { Scene } from "#/chat-scene";

import { CampThread } from "./camp-thread.tsx";
import { ScatterScene } from "./scatter-scene.tsx";

/** @hime5 web.features.home.problem.problem-scene.guide */
const GUIDE = "あの話どこだっけ…？";
/** @hime5 web.features.home.problem.problem-scene.asker */
const ASKER = memberAuthor(MEMBERS.yui);

export const PROBLEM_SCENE: Scene = {
  channel: WHY_CHANNEL,
  time: "今日 21:00",
  author: ASKER,
  heading: { guide: GUIDE, lead: "楽しかった会話も", tail: "あちこちに散らばっちゃう" },
  chatter: [
    {
      author: BOT,
      text: `まかせて！${MASCOT_NAME}がさがしてくるね`,
      reply: { author: ASKER, text: GUIDE },
      reactions: [{ emoji: "🙏", count: 3, by: "others" }],
    },
  ],
  ending: {
    kind: "content",
    content: (
      <>
        <CampThread />
        <ScatterScene />
      </>
    ),
  },
};
