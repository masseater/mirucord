import { CampThread } from "#/features/home/problem/camp-thread";
import { ScatterScene } from "#/features/home/problem/scatter-scene";
import { WHY_CHANNEL, MEMBERS, BOT, memberAuthor } from "#/shared/chat-scene";
import type { Scene } from "#/shared/chat-scene";
import { MASCOT_NAME } from "#/shared/config";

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
