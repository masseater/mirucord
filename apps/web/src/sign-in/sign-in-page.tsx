import { useLocation } from "@tanstack/react-router";
import { Option } from "effect";
import type { ReactNode } from "react";

import { SERVICE_NAME, SIGN_IN_LANDING } from "#/config";
import { AppFrame, MascotTip, Panel } from "#/ui";

import { DiscordSignIn } from "./discord-sign-in.tsx";
import { SIGN_IN_TIP } from "./sign-in-tip.ts";

/** @hime5 web.features.sign-in.ui.sign-in-page.title */
const TITLE = `${SERVICE_NAME} にログイン`;

const callbackUrlOf = (search: string): string | undefined =>
  Option.getOrUndefined(Option.liftPredicate(SIGN_IN_LANDING, () => search === ""));

export const SignInPage = (): ReactNode => {
  const search = useLocation({ select: ({ searchStr }) => searchStr });
  return (
    <AppFrame>
      <MascotTip>{SIGN_IN_TIP}</MascotTip>
      <Panel>
        <h1 className="sr-only">{TITLE}</h1>
        <DiscordSignIn callbackURL={callbackUrlOf(search)} />
      </Panel>
    </AppFrame>
  );
};
