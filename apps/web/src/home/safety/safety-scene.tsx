import { MASCOT_NAME } from "@repo/shared-util-site";

import { SAFETY_CHANNEL, MEMBERS, memberAuthor } from "#/chat-scene";
import type { Scene } from "#/chat-scene";

import { SpecList } from "./spec-list.tsx";

export const SAFETY_SCENE: Scene = {
  channel: SAFETY_CHANNEL,
  time: "今日 21:04",
  heading: { guide: "安心してね！", lead: "大事な思い出だから", tail: "ていねいに預かるよ" },
  figure: <SpecList />,
  chatter: [
    {
      author: memberAuthor(MEMBERS.tanaka),
      text: "暗号化してあるなら、安心して入れられる",
      reactions: [{ emoji: "🔒", count: 3, by: "others" }],
    },
    {
      author: memberAuthor(MEMBERS.yui),
      text: `${MASCOT_NAME}を外したら全部消えるのもいいね`,
      reactions: [{ emoji: "👍", count: 2, by: "me" }],
    },
  ],
  ending: {
    kind: "system",
    event: "pin",
    actor: memberAuthor(MEMBERS.miho),
    text: "がメッセージをこのチャンネルにピン留めしました。",
  },
};
