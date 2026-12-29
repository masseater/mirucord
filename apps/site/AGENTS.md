# site

This workspace is the `Site` Worker of mirucord, built with `@r_masseater/plover` and Effect UI. It draws every screen, including the landing page in `src/landing`.

- `apps/web/alchemy.run.ts` deploys this Worker together with the `Web` Worker. The paths it answers are the `SITE_PATHS` in `apps/web/src/cloudflare/site-routes.ts`; add a path there when you add a route that no listed prefix covers.
- Ask for data only through the `DASHBOARD` binding, whose type is `DashboardEntrypoint` in `libs/dashboard/util-contract`. This Worker holds no Discord token, no user database and no guild data.
- The browser signs in and out by calling `/api/auth` of the `Web` Worker on the same host, so sessions and cookies belong to `apps/web`.
- `messages.text()` returns the text for the locale of the current request. Call it while drawing, never at module scope.
- `src/generated/` is written by the build, and `src/generated/acts/` holds the recorded effects of the landing page. Do not edit it; commit it after a build.
- `src/screens.test.ts` runs the built Worker in Miniflare against a stub of the entrypoint, and `src/oracle.test.ts` runs plover's oracle. Both write `dist`, so the test files run one after another.
- `vp dev` resolves the app from the current directory, so run it in this workspace.
