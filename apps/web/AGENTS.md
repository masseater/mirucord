# web

This workspace is the mirucord web Worker on Cloudflare. It draws the landing page, serves the OAuth flow, answers the site through the `Dashboard` entrypoint, ingests the jobs that `apps/gateway` posts, and serves the read-only MCP servers at `/mcp`. Production runs at `https://mirucord.masseater.dev`.

`apps/site` draws every other screen. `alchemy.run.ts` deploys both Workers, and `src/cloudflare/site-routes.ts` lists the paths that go straight to `apps/site`. Every other path of the host reaches this Worker, which hands the ones it does not serve to `apps/site` through the `SITE` binding, so `apps/site` draws the not-found page.

The landing page stays on TanStack Start, React and Tailwind CSS until plover can draw its effects. Do not add a screen here; add it to `apps/site`.

Migrations are in `drizzle/` and `drizzle-guild/`. Nothing is in real operation yet, so a migration may rebuild a database instead of carrying data over.

`src/routeTree.gen.ts` is generated. Do not edit it.

The SSR and RSC environments bundle separate copies of every module, so a server function runs a different copy of `src/observability/index.server.ts` from the one that handled the request. State that one request shares across both, such as the active tail sample, lives on `globalThis`, the way TanStack Start keeps its own request storage. Give an Effect run inside the request its own tracer, and copy only what it recorded into the request's tail sample. The tracer of another run moves `AsyncLocalStorage` back to where that run began, so `getRequest` of TanStack Start then fails and the page answers 500.
