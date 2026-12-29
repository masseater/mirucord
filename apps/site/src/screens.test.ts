import { expect, layer } from "@effect/vitest";
import { SITE_ORIGIN } from "@repo/shared-util-site";
import { Effect } from "effect";

import { eraseFrom, servedSiteLayer, visit } from "./site-under-test.fixture.ts";

/** @hime5 site.screens.test.screens */
const SCREENS = [
  { at: "/", state: "signedOut", status: 200, shows: "ミルをサーバーに招待" },
  { at: "/dashboard", state: "signedOut", status: 200, shows: "Discord でログイン" },
  { at: "/dashboard", state: "awaiting", status: 200, shows: "ゲーム部" },
  { at: "/dashboard/700", state: "awaiting", status: 200, shows: "雑談" },
  { at: "/sign-in", state: "signedOut", status: 200, shows: "Discord でログイン" },
  { at: "/privacy", state: "signedOut", status: 200, shows: "プライバシーポリシー" },
  { at: "/terms", state: "signedOut", status: 200, shows: "利用規約" },
  { at: "/self-host", state: "signedOut", status: 200, shows: "Cloudflare" },
  { at: "/tech", state: "signedOut", status: 200, shows: "Durable Object" },
  { at: "/dashboard/700/none", state: "signedOut", status: 404, shows: "見つかりません" },
  { at: "/dashboard", state: "down", status: 500, shows: "mirucord" },
] as const;

/** @hime5 site.screens.test.callers */
const CALLERS = [
  { origin: "https://evil.example", fetchSite: "cross-site", status: 403 },
  { origin: SITE_ORIGIN, fetchSite: "same-origin", status: 200 },
] as const;

layer(servedSiteLayer, { timeout: "5 minutes" })((it) => {
  it.effect.each(SCREENS)("$at answers $status while $state", ({ at, state, status, shows }) =>
    Effect.gen(function* screen() {
      const response = yield* visit({ at, state });

      expect(response.status).toBe(status);

      const html = yield* Effect.promise(() => response.text());

      expect(html).toContain(shows);
    }),
  );

  it.effect.each(CALLERS)("a command from $origin answers $status", ({ status, ...caller }) =>
    Effect.gen(function* command() {
      const response = yield* eraseFrom(caller);

      expect(response.status).toBe(status);
    }),
  );
});
