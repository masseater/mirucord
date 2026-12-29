import { defineMessages } from "@r_masseater/plover";

/**
 * @hime5 site.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    landing: { ja: "Discord の思い出をミルと見つけよう" },
    landingDescription: {
      ja: "Discord サーバーの昔の会話や名場面をミルがさがしてきます。ミルを招待するだけで使えます。",
    },
    dashboard: { ja: "管理画面" },
    dashboardDescription: { ja: "招待したサーバーと、つないでいるアプリの管理。" },
    guild: { ja: "サーバーの設定" },
    guildDescription: { ja: "サーバーの取り込みの同意と状況。" },
    signIn: { ja: "ログイン" },
    signInDescription: { ja: "Discord でのログイン。" },
    consent: { ja: "接続の確認" },
    consentDescription: { ja: "アプリとの接続の確認。" },
    privacy: { ja: "プライバシーポリシー" },
    privacyDescription: { ja: "mirucord が受け取る情報と、その扱い。" },
    terms: { ja: "利用規約" },
    termsDescription: { ja: "mirucord の利用条件。" },
    selfHost: { ja: "セルフホスト" },
    selfHostDescription: { ja: "mirucord を自分の Cloudflare アカウントで動かす手順。" },
    tech: { ja: "技術の話" },
    techDescription: { ja: "mirucord の構成、データの流れ、権限と検索の仕組み。" },
    notFound: { ja: "ページが見つかりません" },
    notFoundDescription: { ja: "このアドレスにページはありません。" },
  },
});
