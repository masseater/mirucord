import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { Landing } from "#/features/dashboard/overview/model/sign-in-landing";

export const LandingRedirect = ({ landing }: Readonly<{ landing: Landing }>): ReactNode => {
  if (landing.status === "consent") {
    return <Navigate to="/dashboard/$guildId" params={landing} replace />;
  }
  if (landing.status === "tidy") {
    return <Navigate to="/dashboard" replace />;
  }
  return false;
};
