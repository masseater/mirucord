import { verbatim } from "@r_masseater/plover";
import { ChatAttachment, Heading, List } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";

import type { Tone } from "#/landing/members.ts";
import type { Drawing } from "#/ui/index.ts";

/**
 * @stability experimental
 */
export type EmbedItem<Needs> = Readonly<{
  tone: Tone;
  title: string;
  body: View.Content<never, Needs>;
}>;

const embedOf =
  <Needs>(html: Drawing<never>) =>
  ({ tone, title, body }: EmbedItem<Needs>): View.Content<never, Needs> => {
    const heading = Heading(html, { level: 3, plain: true }).children(verbatim(title));
    return html.li.children(ChatAttachment(html.div, { tone }).children(heading, body));
  };

/** @stability experimental */
export const EmbedStack = <Needs = never>(
  html: Drawing<never>,
  tag: "ol" | "ul",
  items: readonly EmbedItem<Needs>[],
): View.Content<never, Needs> => {
  const rows = pipe(items, Arr.map(embedOf<Needs>(html)));
  if (tag === "ol") {
    return List(html.ol, { gap: "sm" }).children(...rows);
  }
  return List(html.ul, { gap: "sm" }).children(...rows);
};
