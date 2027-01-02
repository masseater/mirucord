import { verbatim } from "@r_masseater/plover";
import { ChatEvent, Cluster, Icon, Text } from "@r_masseater/plover/ui";
import { Option } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ArrowRight, Pin } from "lucide";

import type { Author } from "#/landing/members.ts";

import { AuthorName } from "./avatar.ts";

/** @hime5 site.landing.chat.message.events */
const EVENTS = { join: ArrowRight, pin: Pin } as const;

/** @hime5 site.landing.chat.message.event */
export type SystemEvent = Readonly<{
  kind: keyof typeof EVENTS;
  actor: Author;
  text: string;
  time: string;
}>;

const eventTone = (kind: SystemEvent["kind"]): Option.Option<"online"> =>
  Option.liftPredicate("online" as const, () => kind === "join");

/** @stability experimental */
export const EventLine = (
  html: Html.H<never>,
  { kind, actor, text, time }: SystemEvent,
): View.Content<never> => {
  const icon = Icon(html, { node: EVENTS[kind], size: "md" });
  const clock = Text(html.span, { size: "xs" }).children(verbatim(time));
  const words = html.span.children(verbatim(text));
  const tone = Option.getOrUndefined(eventTone(kind));
  return ChatEvent(html.div).children(
    Text(html.span, { tone }).children(icon),
    Cluster(html.p, { gap: "xs" }).children(AuthorName(html, actor), words, clock),
  );
};
