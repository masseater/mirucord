import { defineMessages } from "@r_masseater/plover";
import { MASCOT_NAME } from "@repo/shared-util-site";

/**
 * @hime5 site.overview.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    tipWithdrawing: { ja: "削除中だよ！" },
    tipCollecting: { ja: "思い出を集めてるよ" },
    tipWelcome: { ja: "{$name}さん、おかえり！" },
    nextSteps: { ja: "次にやること" },
    stepDone: { ja: "済み" },
    adminOnly: { ja: "管理者さんだけが招待できます" },
    invite: { ja: `${MASCOT_NAME}をサーバーに招待` },
    consentTo: { ja: "「{$name}」で同意する" },
    urlTitle: { ja: "ほかのアプリに登録する URL" },
    readable: { ja: `${MASCOT_NAME}がさがせるサーバー` },
    readableFailed: { ja: "サーバーを読み込めませんでした" },
    apps: { ja: "つないでいるアプリ" },
    connectedAt: { ja: "つないだ日時" },
    updatedAt: { ja: "更新日時" },
    unknown: { ja: "不明" },
    disconnect: { ja: "接続を解除" },
    disconnectFailed: { ja: "解除できませんでした" },
    account: { ja: "アカウント" },
    managed: { ja: "あなたが管理しているサーバー" },
    irreversible: { ja: "元に戻せません" },
    erase: { ja: "自分の投稿を削除する" },
    eraseDetail: { ja: "元に戻せません。Discord の投稿は残ります。" },
    eraseConfirm: { ja: "自分の投稿を削除" },
    erased: { ja: "削除しました" },
    guildMissing: { ja: "このサーバーは見つかりません" },
    removeFailed: { ja: "削除できませんでした" },
    deleteAccount: { ja: "アカウントを削除する" },
    deleteConfirm: { ja: "アカウントを削除" },
  },
});
