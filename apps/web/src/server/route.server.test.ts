import { it } from "@effect/vitest";
import { SITE_ORIGIN } from "@repo/shared-util-site";
import { Effect } from "effect";
import { expect } from "vite-plus/test";

import { runTraced } from "#/observability/index.server";

import { route } from "./route.server.ts";

/** @hime5 web.test.app.server.route-server.unknown-path */
const UNKNOWN_PATH = "/nowhere";

it.live("hands a path it does not serve to the site Worker", () =>
  Effect.gen(function* unknownPath() {
    const response = yield* Effect.promise(() =>
      runTraced(route(new Request(`${SITE_ORIGIN}${UNKNOWN_PATH}`))),
    );
    const body = yield* Effect.promise(() => response.text());

    expect(body).toBe(UNKNOWN_PATH);
  }),
);
