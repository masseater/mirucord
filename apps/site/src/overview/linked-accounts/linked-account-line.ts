import { verbatim } from "@r_masseater/plover";
import { Badge, Cluster, Text } from "@r_masseater/plover/ui";
import { Array as Arr } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { PublicConnection } from "#/contract/index.ts";

import { messages } from "./messages.ts";

/** @stability experimental */
export const LinkedAccountLine = <Msg>(
  html: Html.H<Msg>,
  { type, name, verified }: PublicConnection,
): View.Content<Msg> => {
  const mark = Text(html.span, { size: "sm", quiet: true }).children(messages.text("verified"));
  return Cluster(html.span, { gap: "sm", align: "center" }).children(
    Badge(html.span, { tone: "lavender" }).attr("translate", "no").children(verbatim(type)),
    Text(html.span, { bold: true }).attr("translate", "no").children(verbatim(name)),
    ...Arr.filter([mark], () => verified),
  );
};
