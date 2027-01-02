import { plain } from "@r_masseater/plover";
import { Heading, Main } from "@r_masseater/plover/ui";
import { Option, Schema } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { MascotTip } from "#/ui/index.ts";

import { ConsentForm } from "./consent-form.ts";
import { messages } from "./messages.ts";

const { text } = messages;

const missing = (html: Html.H<never>): readonly View.Content<never>[] => [
  Heading(html, { level: 1 }).children(text("missingTitle")),
  MascotTip(html, text("missingTip")),
];

/** @stability experimental */
export const ConsentPage = plain(
  "ConsentPage",
  Schema.Struct({ clientId: Schema.Option(Schema.String) }),
  (html, props) =>
    Main(html, { width: "md", gap: "lg" }).children(
      ...Option.match(props.clientId, {
        onNone: () => missing(html),
        onSome: (clientId) => [ConsentForm(html, { props: { clientId } })],
      }),
    ),
);
