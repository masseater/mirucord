import { SELF_HOST_PATH, TECH_PATH } from "@repo/shared-util-site";

/** @hime5 site.landing.channels.guides */
export const GUIDES = [
  { href: TECH_PATH, name: "技術の話", kind: "text" },
  { href: SELF_HOST_PATH, name: "セルフホスト", kind: "text" },
] as const;
