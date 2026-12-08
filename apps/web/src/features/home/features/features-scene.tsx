import { FeatureGrid } from "#/features/home/features/feature-grid";
import { FEATURES_CHANNEL, MEMBERS, BOT, memberAuthor } from "#/shared/chat-scene";
import type { Scene, ChatLine } from "#/shared/chat-scene";
import { MASCOT_NAME } from "#/shared/config";

const WORRY: ChatLine = {
  author: memberAuthor(MEMBERS.yui),
  text: "運営チャンネルの話まで出てきたらどうしようって思ってた",
  reactions: [],
};

export const FEATURES_SCENE: Scene = {
  channel: FEATURES_CHANNEL,
  time: "今日 21:02",
  heading: { lead: `${MASCOT_NAME}は見ていいとこしか見ないよ！` },
  figure: <FeatureGrid />,
  reactions: [
    { emoji: "👀", count: 3, by: "others" },
    { emoji: "✅", count: 2, by: "me" },
  ],
  chatter: [
    WORRY,
    {
      author: BOT,
      text: "出てこないよ！あなたが読めるチャンネルだけ見るね",
      reply: WORRY,
      reactions: [{ emoji: "🙆", count: 3, by: "others" }],
    },
    {
      author: memberAuthor(MEMBERS.tanaka),
      text: "書きこまないなら、うちの鯖でも入れやすいな",
      reactions: [{ emoji: "👍", count: 4, by: "others" }],
    },
  ],
  ending: { kind: "none" },
};
