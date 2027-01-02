import { Surface } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { MascotTip } from "#/ui/index.ts";

import { DiscordSignIn } from "./buttons.ts";
import { messages } from "./messages.ts";

/** @stability experimental */
export const SignInPanel = <Msg>(
  html: Html.H<Msg>,
  { to }: Readonly<{ to: string | undefined }>,
): readonly View.Content<Msg>[] => [
  MascotTip(html, messages.text("welcome")),
  Surface(html.section, { padding: "lg" }).children(DiscordSignIn(html, { props: { to } })),
];
