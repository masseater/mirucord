import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Effect } from "effect";
import { useCallback } from "react";

import { DASHBOARD_PATH } from "#/shared/config";
import { dashboardQuery } from "#/shared/dashboard/dashboard";

/** @hime5 web.shared.dashboard.model.use-return-to-dashboard.departure */
export type Departure = "stay" | "leave";

export const useReturnToDashboard = (): ((departure: Departure) => Promise<void>) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useCallback(
    (departure: Departure) => {
      const refresh = Effect.promise(() =>
        queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey }),
      );
      const leave = Effect.promise(() => navigate({ to: DASHBOARD_PATH }));
      const after = { stay: refresh, leave: refresh.pipe(Effect.andThen(leave)) } as const;
      return run(after[departure]);
    },
    [navigate, queryClient],
  );
};
