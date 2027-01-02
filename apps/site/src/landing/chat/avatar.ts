import { verbatim } from "@r_masseater/plover";
import { ChatAvatar, Text } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { Author } from "#/landing/members.ts";
import { Mascot } from "#/ui/index.ts";

/** @hime5 site.landing.chat.avatar.mascot-sizes */
const MASCOT_SIZES = { xs: 13, md: 32 } as const;

/** @hime5 site.landing.chat.avatar.mention */
const MENTION = "@";

/** @stability experimental */
export const Avatar = (
  html: Html.H<never>,
  { author, size }: Readonly<{ author: Author; size: keyof typeof MASCOT_SIZES }>,
): View.Content<never> => {
  if (author.kind === "bot") {
    return ChatAvatar(html.span, { tone: "lavender", size }).children(
      Mascot(html, { size: MASCOT_SIZES[size] }),
    );
  }
  return ChatAvatar(html.span, { tone: author.tone, size }).children(verbatim(author.initial));
};

/** @stability experimental */
export const AuthorName = (html: Html.H<never>, { name, tone }: Author): View.Content<never> =>
  Text(html.span, { tone, bold: true }).children(verbatim(name));

/** @stability experimental */
export const Mentioned = (html: Html.H<never>, { name, tone }: Author): View.Content<never> =>
  Text(html.span, { tone, bold: true }).children(verbatim(`${MENTION}${name}`));
