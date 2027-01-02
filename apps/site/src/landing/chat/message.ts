import { verbatim } from "@r_masseater/plover";
import { ChatBody, ChatMessage, ChatReply, Cluster, Text } from "@r_masseater/plover/ui";
import { Array as Arr, Option, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { Author } from "#/landing/members.ts";

import { AuthorName, Avatar, Mentioned } from "./avatar.ts";

/** @hime5 site.landing.chat.message.reply */
export type Reply = Readonly<{ author: Author; text: string }>;

/** @hime5 site.landing.chat.message.said */
export type Said = Readonly<{ author: Author; time: string; reply?: Reply | undefined }>;

const replyOf = (html: Html.H<never>, reply: Reply | undefined): readonly View.Content<never>[] =>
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
export const messageBox = (html: Html.H<never>): Box => ChatMessage(html.div);

/** @stability experimental */
export const Message = <Needs = never>(
  html: Html.H<never>,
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

/** @stability experimental */
export const linesOf = (
  html: Html.H<never>,
  texts: readonly string[],
): readonly View.Content<never>[] =>
  pipe(
    texts,
    Arr.map((text) => html.span.children(verbatim(text))),
  );

/** @stability experimental */
export const paragraphs = (
  html: Html.H<never>,
  texts: readonly string[],
): readonly View.Content<never>[] =>
  pipe(
    texts,
    Arr.map((text) => html.p.children(verbatim(text))),
  );
