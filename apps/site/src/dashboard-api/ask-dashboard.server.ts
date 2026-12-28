import type { DashboardEntrypoint } from "@repo/dashboard-util-contract";
import { env } from "cloudflare:workers";
import { Cause, Effect, Option, pipe } from "effect";
import { Headers as Http, HttpServerRequest } from "effect/http";

import { ActionFailed } from "./action-failed.ts";

/** @hime5 site.dashboard-api.ask-dashboard.cookie */
const COOKIE = "cookie";

type Ask<Value> = (dashboard: DashboardEntrypoint, caller: Headers) => Promise<Value>;

/** @hime5 site.dashboard-api.ask-dashboard.caller */
const caller = Effect.serviceOption(HttpServerRequest.HttpServerRequest).pipe(
  Effect.map(
    Option.match({
      onNone: () => new Headers(),
      onSome: ({ headers }) =>
        new Headers(
          pipe(
            Http.get(headers, COOKIE),
            Option.map((cookie) => ({ cookie })),
            Option.getOrElse(() => ({})),
          ),
        ),
    }),
  ),
);

export const askDashboard = <Value>(ask: Ask<Value>): Effect.Effect<Value> =>
  caller.pipe(Effect.flatMap((headers) => Effect.promise(() => ask(env.DASHBOARD, headers))));

/** @stability experimental */
export const tellDashboard = <Value>(ask: Ask<Value>): Effect.Effect<Value, ActionFailed> =>
  askDashboard(ask).pipe(
    Effect.tapCause((cause) =>
      Effect.logError("Dashboard action failed").pipe(
        Effect.annotateLogs({ cause: Cause.pretty(cause) }),
      ),
    ),
    Effect.catchDefect(() => Effect.fail(ActionFailed.make())),
  );
