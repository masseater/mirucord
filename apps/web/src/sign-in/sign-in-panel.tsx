import type { ReactNode } from "react";

import { MascotTip, Panel } from "#/ui";

import { DiscordSignIn } from "./discord-sign-in.tsx";
import { SIGN_IN_TIP } from "./sign-in-tip.ts";

export const SignInPanel = ({
  title,
  returnTo,
}: Readonly<{ title: string; returnTo: string }>): ReactNode => (
  <>
    <MascotTip>{SIGN_IN_TIP}</MascotTip>
    <Panel>
      <h1 className="text-dc-bright font-maru text-2xl font-black">{title}</h1>
      <DiscordSignIn callbackURL={returnTo} />
    </Panel>
  </>
);
