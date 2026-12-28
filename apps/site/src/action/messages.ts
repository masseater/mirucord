import { defineMessages } from "@r_masseater/plover";

/**
 * @hime5 site.action.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    refresh: { ja: "一覧を更新" },
    signedOut: { ja: "ログインの期限が切れました" },
    forbidden: { ja: "サーバー管理の権限がありません" },
    about: { ja: "（{$name}）" },
  },
});
