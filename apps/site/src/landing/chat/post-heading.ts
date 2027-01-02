import { Heading, Stack } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { linesOf, paragraphs } from "./message.ts";

/** @hime5 site.landing.chat.post-heading.post */
export type Post = Readonly<{ guide: readonly string[]; lines: readonly string[] }>;

/** @stability experimental */
export const PostHeading = (
  html: Html.H<never>,
  { guide, lines }: Post,
): readonly View.Content<never>[] => {
  const words = Stack(html.span, { gap: "none" }).children(...linesOf(html, lines));
  return [...paragraphs(html, guide), Heading(html, { level: 2, lead: true }).children(words)];
};
