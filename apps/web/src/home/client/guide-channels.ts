import { SELF_HOST_PATH, TECH_PATH } from "@repo/shared-util-site";

/** @hime5 web.features.home.client.guide-channels.guide-channels */
export const GUIDE_CHANNELS = [
  { href: TECH_PATH, name: "技術の話", kind: "text" },
  { href: SELF_HOST_PATH, name: "セルフホスト", kind: "text" },
] as const;
