import { Heading, Surface } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";

import type { Drawing, Label } from "./view.ts";

/** @stability experimental */
export const Panel = <Msg, Needs>(
  html: Drawing<Msg>,
  title: Label,
  children: readonly View.Content<Msg, Needs>[],
): View.Content<Msg, Needs> =>
  Surface(html.section, { padding: "lg", gap: "md" }).children(
    Heading(html, { level: 2 }).children(title),
    ...children,
  );
