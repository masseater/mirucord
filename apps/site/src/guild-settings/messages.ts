import { defineMessages } from "@r_masseater/plover";
import { MASCOT_NAME } from "@repo/shared-util-site";

/**
 * @hime5 site.guild-settings.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    title: { ja: "サーバーの設定" },
    back: { ja: "サーバー一覧" },
    notManaged: { ja: "このサーバーの設定は開けないよ" },
    tipAwaiting: { ja: "よければ同意してね" },
    tipCollecting: { ja: "思い出を集めてるよ" },
    tipDone: { ja: "思い出を集めたよ" },
    tipWithdrawing: { ja: "削除中だよ！" },
    granted: { ja: "同意済み" },
    grantedAt: { ja: "同意した日時" },
    withdrawing: { ja: "削除中" },
    share: { ja: "メンバーに URL を共有" },
    ingest: { ja: "取り込みの状況" },
    stored: { ja: "思い出 {$count} 件" },
    posts: { ja: "投稿 {$count} 件" },
    postMessages: { ja: "メッセージ {$count} 件" },
    readable: { ja: `${MASCOT_NAME}が見られるチャンネル` },
    noReadable: { ja: `${MASCOT_NAME}が見られるチャンネルがありません` },
    noPosts: { ja: "投稿はありません" },
    notice: { ja: "お知らせを投稿するチャンネル" },
    consent: { ja: "取り込みに同意する" },
    consentFailed: { ja: "保存できませんでした" },
    invalidNotice: { ja: "このチャンネルには投稿できません" },
    stillWithdrawing: { ja: "削除が終わるまで同意できません" },
    noticeForbidden: { ja: `${MASCOT_NAME}はこのチャンネルに投稿できません` },
    noticeMissing: { ja: "このチャンネルは見つかりません" },
    noticeFailed: { ja: "お知らせを投稿できませんでした" },
    irreversible: { ja: "元に戻せません" },
    revoke: { ja: "同意を取り消す" },
    revokeConfirm: { ja: "同意を取り消してデータを削除する" },
    revokeFailed: { ja: "取り消せませんでした" },
    purge: { ja: "今すぐ削除" },
    purgeFailed: { ja: "削除できませんでした" },
    notPaused: { ja: "取り込みを再開したので削除しませんでした" },
  },
});
