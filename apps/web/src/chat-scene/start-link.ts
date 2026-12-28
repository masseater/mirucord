import { DASHBOARD_PATH } from "@repo/shared-util-site";

/** @hime5 web.shared.chat-scene.common.start-link.action-link */
export type ActionLink = Readonly<{ href: string; label: string }>;

export const START_LINK: ActionLink = {
  href: DASHBOARD_PATH,
  label: "Discord でログインしてはじめる",
};
