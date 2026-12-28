import { defineMessages } from "@r_masseater/plover";

/**
 * @hime5 site.auth.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    welcome: { ja: "おかえり！" },
    signInTo: { ja: "{$service} にログイン" },
    signIn: { ja: "Discord でログイン" },
    signInFailed: { ja: "ログインできませんでした" },
    signOut: { ja: "ログアウト" },
    signOutFailed: { ja: "ログアウトできませんでした" },
    load: { ja: "Discord から読み込む" },
    reload: { ja: "選び直す" },
    linkFailed: { ja: "Discord に移れませんでした" },
  },
});
