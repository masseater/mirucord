import { verbatim } from "@r_masseater/plover";
import {
  ChatBody,
  ChatEvent,
  ChatMessage,
  ChatReply,
  Cluster,
  Icon,
  Text,
} from "@r_masseater/plover/ui";
import { Array as Arr, Option, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ArrowRight, Pin } from "lucide";

import type { Author } from "#/landing/members.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { AuthorName, Avatar, Mentioned } from "./avatar.ts";

/** @hime5 site.landing.chat.message.reply */
export type Reply = Readonly<{ author: Author; text: string }>;

/** @hime5 site.landing.chat.message.said */
export type Said = Readonly<{ author: Author; time: string; reply?: Reply | undefined }>;

const replyOf = (html: Drawing<never>, reply: Reply | undefined): readonly Shown<never>[] =>
  pipe(
    Option.fromUndefinedOr(reply),
    Option.map(({ author, text }) =>
      ChatReply(html.div).children(
        Avatar(html, { author, size: "xs" }),
        Mentioned(html, author),
        Text(html.span, { tone: "muted", truncate: true }).children(verbatim(text)),
      ),
    ),
    Option.toArray,
  );

/** @hime5 site.landing.chat.message.box */
type Box = ReturnType<Html.H<never>["div"]["attr"]>;

/** @stability experimental */
export const messageBox = (html: Drawing<never>): Box => ChatMessage(html.div);

/** @stability experimental */
export const Message = <Needs = never>(
  html: Drawing<never>,
  { author, time, reply, box }: Said & Readonly<{ box?: Box }>,
  children: readonly View.Content<never, Needs>[],
): View.Content<never, Needs> => {
  const clock = Text(html.span, { size: "xs", tone: "muted" }).children(verbatim(time));
  const head = Cluster(html.p, { gap: "sm", align: "center" }).children(
    AuthorName(html, author),
    clock,
  );
  const body = ChatBody(html.div).children(head, ...children);
  return (box ?? messageBox(html)).children(
    ...replyOf(html, reply),
    Avatar(html, { author, size: "md" }),
    body,
  );
};

/** @hime5 site.landing.chat.message.events */
const EVENTS = { join: ArrowRight, pin: Pin } as const;

/** @hime5 site.landing.chat.message.event */
export type SystemEvent = Readonly<{
  kind: keyof typeof EVENTS;
  actor: Author;
  text: string;
  time: string;
}>;

const eventTone = (kind: SystemEvent["kind"]): "online" | undefined =>
  pipe(
    Option.liftPredicate("online" as const, () => kind === "join"),
    Option.getOrUndefined,
  );

/** @stability experimental */
export const EventLine = (
  html: Drawing<never>,
  { kind, actor, text, time }: SystemEvent,
): Shown<never> => {
  const icon = Icon(html, { node: EVENTS[kind], size: "md" });
  const clock = Text(html.span, { size: "xs" }).children(verbatim(time));
  const words = html.span.children(verbatim(text));
  return ChatEvent(html.div).children(
    Text(html.span, { tone: eventTone(kind) }).children(icon),
    Cluster(html.p, { gap: "xs" }).children(AuthorName(html, actor), words, clock),
  );
};

/** @stability experimental */
export const linesOf = (html: Drawing<never>, texts: readonly string[]): readonly Shown<never>[] =>
  pipe(
    texts,
    Arr.map((text) => html.span.children(verbatim(text))),
  );

/** @stability experimental */
export const paragraphs = (
  html: Drawing<never>,
  texts: readonly string[],
): readonly Shown<never>[] =>
  pipe(
    texts,
    Arr.map((text) => html.p.children(verbatim(text))),
  );
