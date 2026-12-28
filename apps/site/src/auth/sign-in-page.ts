import { plain } from "@r_masseater/plover";
import { Heading, Main } from "@r_masseater/plover/ui";
import { SERVICE_NAME, SIGN_IN_LANDING } from "@repo/shared-util-site";
import { Option, Schema } from "effect";

import { messages } from "./messages.ts";
import { SignInPanel } from "./sign-in-panel.ts";

const landingFor = (clientId: Option.Option<string>): string | undefined =>
  Option.match(clientId, {
    onNone: () => Option.some(SIGN_IN_LANDING),
    onSome: () => Option.none<string>(),
  }).pipe(Option.getOrUndefined);

/** @stability experimental */
export const SignInPage = plain(
  "SignInPage",
  Schema.Struct({ clientId: Schema.Option(Schema.String) }),
  (html, { clientId }) =>
    Main(html, { width: "md", gap: "lg" }).children(
      Heading(html, { level: 1, hidden: true }).children(
        messages.text("signInTo", { service: SERVICE_NAME }),
      ),
      ...SignInPanel(html, { to: landingFor(clientId) }),
    ),
);
