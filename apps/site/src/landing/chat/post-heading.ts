import { Heading, Stack } from "@r_masseater/plover/ui";

import type { Drawing, Shown } from "#/ui/index.ts";

import { linesOf, paragraphs } from "./message.ts";

/** @hime5 site.landing.chat.post-heading.post */
export type Post = Readonly<{ guide: readonly string[]; lines: readonly string[] }>;

/** @stability experimental */
export const PostHeading = (
  html: Drawing<never>,
  { guide, lines }: Post,
): readonly Shown<never>[] => {
  const words = Stack(html.span, { gap: "none" }).children(...linesOf(html, lines));
  return [...paragraphs(html, guide), Heading(html, { level: 2, lead: true }).children(words)];
};
