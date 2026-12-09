import { FAQ_CHANNEL } from "#/chat-scene";
import type { Scene } from "#/chat-scene";

import { FaqThread } from "./faq-thread.tsx";

export const FAQ_SCENE: Scene = {
  channel: FAQ_CHANNEL,
  time: "今日 21:05",
  heading: { guide: "なんでも聞いてね！", lead: "よくある質問" },
  ending: { kind: "content", content: <FaqThread /> },
};
