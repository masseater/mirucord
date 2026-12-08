import { FaqThread } from "#/features/home/faq/faq-thread";
import { FAQ_CHANNEL } from "#/shared/chat-scene";
import type { Scene } from "#/shared/chat-scene";

export const FAQ_SCENE: Scene = {
  channel: FAQ_CHANNEL,
  time: "今日 21:05",
  heading: { guide: "なんでも聞いてね！", lead: "よくある質問" },
  ending: { kind: "content", content: <FaqThread /> },
};
