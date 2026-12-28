import { defineMessages } from "@r_masseater/plover";
import { SERVICE_NAME } from "@repo/shared-util-site";

/**
 * @hime5 site.linked-accounts.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    title: { ja: "連携アカウントの公開" },
    intro: {
      ja: `Discord のプロフィールで全員に公開している連携アカウントから選んだものを、${SERVICE_NAME} のどのサーバーでも見せます。読み込みに使った Discord の許可は、選び終えたら手放します。`,
    },
    subject: { ja: "連携アカウント" },
    withdraw: { ja: "公開をやめる" },
    withdrawFailed: { ja: "やめられませんでした" },
    pick: { ja: `${SERVICE_NAME} で見せるものを選んでください` },
    none: { ja: "Discord のプロフィールで全員に公開している連携アカウントがありません" },
    publish: { ja: "選んだものを公開する" },
    discard: { ja: "選ばずにやめる" },
    saveFailed: { ja: "保存できませんでした" },
    verified: { ja: "確認済み" },
  },
});
