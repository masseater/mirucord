import { useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DiscordSignIn } from "#/shared/sign-in";

export const SignInAgain = (): ReactNode => {
  const pathname = useLocation({ select: (location) => location.pathname });
  return <DiscordSignIn callbackURL={pathname} />;
};
