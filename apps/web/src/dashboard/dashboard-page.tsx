import { useSuspenseQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DASHBOARD_NAME, SIGN_IN_LANDING } from "#/config";
import { SignInPanel } from "#/sign-in";
import { AppFrame } from "#/ui";

import { dashboardQuery } from "./core/index.ts";
import { DashboardView } from "./dashboard-view.tsx";
import { landingOf, LandingRedirect } from "./overview/index.ts";

export const DashboardPage = (): ReactNode => {
  const { data } = useSuspenseQuery(dashboardQuery);
  const search = useSearch({ from: "/dashboard/" });
  const landing = landingOf({ dashboard: data, search });
  return (
    <AppFrame>
      <LandingRedirect landing={landing} />
      {data.status === "signedOut" && (
        <SignInPanel title={DASHBOARD_NAME} returnTo={SIGN_IN_LANDING} />
      )}
      {data.status === "ready" && <DashboardView dashboard={data} />}
    </AppFrame>
  );
};
