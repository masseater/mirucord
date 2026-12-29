import { verbatim } from "@r_masseater/plover";
import { ChatAttachment, Cluster, Surface, Text } from "@r_masseater/plover/ui";

import { Avatar, Message, paragraphs } from "#/landing/chat/index.ts";
import { MEMBERS } from "#/landing/members.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

/** @stability experimental */
export const campThread = (html: Drawing<never>): Shown<never> => {
  const title = Cluster(Text(html.p, { size: "sm", bold: true }), { gap: "sm" });
  const count = Text(html.span, { tone: "link" }).children(verbatim("128 件のメッセージ ›"));
  const last = Text(html.p, { size: "sm", tone: "muted" });
  const said = Text(html.span, { truncate: true }).children(verbatim("火力つよすぎでは 3 日前"));
  const name = html.span.children(verbatim("キャンプ計画"));
  const face = Avatar(html, { author: MEMBERS.miho, size: "xs" });
  const card = Surface(html.div, { flat: true, padding: "sm", gap: "xs" }).children(
    title.children(name, count),
    Cluster(last, { gap: "xs", align: "center", nowrap: true }).children(face, said),
  );
  return Message(html, { author: MEMBERS.kenta, time: "今日 21:01" }, [
    ...paragraphs(html, ["キャンプの話はスレッドに分けとくね"]),
    ChatAttachment(html.div, { width: "sm" }).children(card),
  ]);
};
