import { Heading, Surface } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { Label } from "./view.ts";

/** @stability experimental */
export const Panel = <Msg, Needs>(
  html: Html.H<Msg>,
  title: Label,
  children: readonly View.Content<Msg, Needs>[],
): View.Content<Msg, Needs> =>
  Surface(html.section, { padding: "lg", gap: "md" }).children(
    Heading(html, { level: 2 }).children(title),
    ...children,
  );
