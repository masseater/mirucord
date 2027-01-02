import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { MIRU } from "#/landing/members.ts";
import type { Author } from "#/landing/members.ts";

import { Message, paragraphs } from "./message.ts";
import type { Reply } from "./message.ts";
import { PostHeading } from "./post-heading.ts";
import type { Post } from "./post-heading.ts";
import { Reactions } from "./reactions.ts";
import type { Reaction } from "./reactions.ts";

/** @hime5 site.landing.chat.scene.chat-line */
export type ChatLine = Readonly<{
  author: Author;
  text: string;
  reply?: Reply;
  reactions: readonly Reaction[];
}>;

type Opening<Needs> = Readonly<{
  time: string;
  author?: Author;
  post: Post;
  figure: readonly View.Content<never, Needs>[];
  reactions: readonly Reaction[];
}>;

/** @stability experimental */
export const OpeningPost = <Needs = never>(
  html: Html.H<never>,
  { time, author = MIRU, post, figure, reactions }: Opening<Needs>,
): View.Content<never, Needs> =>
  Message<Needs>(html, { author, time }, [
    ...PostHeading(html, post),
    ...figure,
    ...Reactions(html, reactions),
  ]);

/** @stability experimental */
export const Chatter = (
  html: Html.H<never>,
  time: string,
  lines: readonly ChatLine[],
): readonly View.Content<never>[] =>
  pipe(
    lines,
    Arr.map(({ author, text, reply, reactions }) =>
      Message(html, { author, time, reply }, [
        ...paragraphs(html, [text]),
        ...Reactions(html, reactions),
      ]),
    ),
  );
