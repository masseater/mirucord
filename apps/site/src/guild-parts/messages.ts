import { defineMessages } from "@r_masseater/plover";
import { MASCOT_NAME } from "@repo/shared-util-site";

/**
 * @hime5 site.guild-parts.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    unreadable: { ja: `${MASCOT_NAME}が見られないチャンネル` },
    awaiting: { ja: "同意待ち" },
    withdrawing: { ja: "削除中" },
    paused: { ja: "30 日後に削除" },
    cleared: { ja: "停止中" },
    waiting: { ja: "取り込み待ち" },
    backfilling: { ja: "取り込み中" },
    done: { ja: "取り込み済み" },
    announcement: { ja: "アナウンス" },
    voice: { ja: "ボイス" },
    stage: { ja: "ステージ" },
    forum: { ja: "フォーラム" },
  },
});
