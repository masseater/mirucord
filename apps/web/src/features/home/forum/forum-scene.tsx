import { ForumPosts } from "#/features/home/forum/forum-posts";
import { FORUM_CHANNEL, MEMBERS, BOT, memberAuthor } from "#/shared/chat-scene";
import type { Scene, ChatLine } from "#/shared/chat-scene";
import { MASCOT_NAME } from "#/shared/config";

const RECIPE: ChatLine = {
  author: memberAuthor(MEMBERS.miho),
  text: `レシピのまとめも${MASCOT_NAME}に聞けば一発じゃん`,
  reactions: [],
};

export const FORUM_SCENE: Scene = {
  channel: FORUM_CHANNEL,
  time: "今日 21:01",
  heading: {
    guide: "フォーラムもまかせてね！",
    lead: "フォーラムの投稿も",
    tail: `${MASCOT_NAME}が返信まで読むよ`,
  },
  figure: <ForumPosts />,
  chatter: [
    {
      author: memberAuthor(MEMBERS.kenta),
      text: "しおりのスレ、返信 40 件こえてて追えてなかったから助かる",
      reactions: [{ emoji: "🙏", count: 2, by: "others" }],
    },
    RECIPE,
    {
      author: BOT,
      text: "まかせて！返信のおくのほうまで読むよ",
      reply: RECIPE,
      reactions: [{ emoji: "💜", count: 3, by: "me" }],
    },
  ],
  ending: { kind: "none" },
};
