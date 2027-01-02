import { verbatim } from "@r_masseater/plover";
import { ButtonLink, Cluster, tones } from "@r_masseater/plover/ui";
import { DASHBOARD_PATH } from "@repo/shared-util-site";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

type Target = Parameters<typeof ButtonLink>[1];

/** @hime5 site.landing.chat.action-links.start */
const START = "Discord でログインしてはじめる";

/** @stability experimental */
export const ActionLinks = (
  html: Html.H<never>,
  { size, target, label }: Readonly<{ size: "md" | "lg"; target: Target; label: string }>,
): View.Content<never> => {
  const start = ButtonLink(html, { href: DASHBOARD_PATH, size, round: true });
  const other = ButtonLink(html, { ...target, size, round: true, tone: tones().accent });
  return Cluster(html.div, { gap: "sm" }).children(
    start.children(verbatim(START)),
    other.children(verbatim(label)),
  );
};
