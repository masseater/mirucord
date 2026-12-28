import { defineMessages } from "@r_masseater/plover";
import { MASCOT_NAME } from "@repo/shared-util-site";

/**
 * @hime5 site.mcp-consent.messages.messages
 * @stability experimental
 */
export const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    tip: { ja: `${MASCOT_NAME}とつなぐよ` },
    scope: { ja: "あなたが Discord で読めるチャンネルのメッセージを読みます" },
    allow: { ja: "つなぐ" },
    deny: { ja: "やめる" },
    failed: { ja: "つなげませんでした" },
    missingTip: { ja: "あれれ、つなぐ相手が見つからないよ" },
    missingTitle: { ja: "この画面はアプリから開いてね" },
  },
});
