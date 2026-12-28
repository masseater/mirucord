import { verbatim } from "@r_masseater/plover";
import { Cluster, List, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";

import type { ForumPost, ForumPosts } from "#/contract/index.ts";
import { IngestBadge } from "#/guild-parts/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

const isCounted = ({ ingest }: ForumPost): boolean =>
  ingest !== "awaiting" && ingest !== "unreadable";

const rowOf =
  <Msg>(html: Drawing<Msg>) =>
  (post: ForumPost): Shown<Msg> => {
    const { name, ingest, messages: count } = post;
    const counted = Text(html.span, { size: "sm", quiet: true }).children(
      text("postMessages", { count }),
    );
    const badge = IngestBadge(html, ingest);
    const facts = Cluster(html.span, { gap: "sm", align: "center" }).children(
      ...Arr.filter([counted], () => isCounted(post)),
      ...Arr.filter([badge], () => ingest !== "awaiting"),
    );
    const title = html.span.attr("translate", "no").children(verbatim(name));
    const row = Cluster(html.div, { gap: "sm", justify: "between", align: "center" });
    return html.li.children(row.children(title, facts));
  };

/** @stability experimental */
export const forumPostList = <Msg>(html: Drawing<Msg>, found: ForumPosts): Shown<Msg> => {
  if (found.status !== "ready") {
    return html.span;
  }
  const rows = pipe(found.posts, Arr.map(rowOf(html)));
  return Arr.match(rows, {
    onEmpty: () => Text(html.p, { size: "sm", quiet: true }).children(text("noPosts")),
    onNonEmpty: (drawn) => List(html.ul, { gap: "xs" }).children(...drawn),
  });
};
