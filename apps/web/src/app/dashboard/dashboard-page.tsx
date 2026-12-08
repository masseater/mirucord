import { useSuspenseQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DashboardView } from "#/app/dashboard/dashboard-view";
import { landingOf, LandingRedirect } from "#/features/dashboard/overview";
import { DASHBOARD_NAME, SIGN_IN_LANDING } from "#/shared/config";
import { dashboardQuery } from "#/shared/dashboard";
import { SignInPanel } from "#/shared/sign-in";
import { AppFrame } from "#/shared/ui/app-frame";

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
