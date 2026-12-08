import type { ReactNode } from "react";

import { DiscordSignIn } from "#/shared/sign-in/ui/discord-sign-in";
import { SIGN_IN_TIP } from "#/shared/sign-in/ui/sign-in-tip";
import { MascotTip } from "#/shared/ui/mascot-tip";
import { Panel } from "#/shared/ui/panel";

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
