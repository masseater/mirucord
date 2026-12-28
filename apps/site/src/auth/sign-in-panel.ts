import { Surface } from "@r_masseater/plover/ui";

import { MascotTip } from "#/ui/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { DiscordSignIn } from "./buttons.ts";
import { messages } from "./messages.ts";

/** @stability experimental */
export const SignInPanel = <Msg>(
  html: Drawing<Msg>,
  { to }: Readonly<{ to: string | undefined }>,
): readonly Shown<Msg>[] => [
  MascotTip(html, messages.text("welcome")),
  Surface(html.section, { padding: "lg" }).children(DiscordSignIn(html, { props: { to } })),
];
