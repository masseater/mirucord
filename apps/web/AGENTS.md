# web

This workspace is the mirucord web Worker on Cloudflare. It serves the OAuth flow, answers the site through the `Dashboard` entrypoint, ingests the jobs that `apps/gateway` posts, and serves the read-only MCP servers at `/mcp`. Production runs at `https://mirucord.masseater.dev`.

`apps/site` draws every screen. `alchemy.run.ts` deploys both Workers, and `src/cloudflare/site-routes.ts` lists the paths that go straight to `apps/site`. Every other path of the host reaches this Worker, which hands the ones it does not serve to `apps/site` through the `SITE` binding, so `apps/site` draws the not-found page.

Do not add a screen here; add it to `apps/site`.

Alchemy bundles `src/server/index.ts` without Vite, so do not use `import.meta.glob` or other features of Vite here. `src/server/server.startup.test.ts` starts that bundle.

Migrations are in `drizzle/` for D1 and in `src/guild-message/generated/` for the Durable Object of each guild. `drizzle-kit` also writes `src/guild-message/generated/migrations.js`, which the Worker imports. Nothing is in real operation yet, so a migration may rebuild a database instead of carrying data over.
