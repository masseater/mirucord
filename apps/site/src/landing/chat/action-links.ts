import { verbatim } from "@r_masseater/plover";
import { ButtonLink, Cluster, tones } from "@r_masseater/plover/ui";
import { DASHBOARD_PATH } from "@repo/shared-util-site";

import type { Drawing, Shown } from "#/ui/index.ts";

/** @hime5 site.landing.chat.action-links.start */
const START = "Discord でログインしてはじめる";

/** @stability experimental */
export const ActionLinks = (
  html: Drawing<never>,
  { size, href, label }: Readonly<{ size: "md" | "lg"; href: string; label: string }>,
): Shown<never> => {
  const start = ButtonLink(html, { href: DASHBOARD_PATH, size, round: true });
  const other = ButtonLink(html, { href, size, round: true, tone: tones().accent });
  return Cluster(html.div, { gap: "sm" }).children(
    start.children(verbatim(START)),
    other.children(verbatim(label)),
  );
};
