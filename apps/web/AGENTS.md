# web

This workspace is the mirucord web Worker on Cloudflare. It serves the dashboard and the OAuth flow, ingests the jobs that `apps/gateway` posts, and serves the read-only MCP servers at `/mcp`. Production runs at `https://mirucord.masseater.dev`.

Migrations are in `drizzle/` and `drizzle-guild/`. Nothing is in real operation yet, so a migration may rebuild a database instead of carrying data over.

`src/routeTree.gen.ts` is generated. Do not edit it.

The SSR and RSC environments bundle separate copies of every module, so a server function runs a different copy of `src/observability/index.server.ts` from the one that handled the request. State that one request shares across both, such as the active tail sample, lives on `globalThis`, the way TanStack Start keeps its own request storage. Give an Effect run inside the request its own tracer, and copy only what it recorded into the request's tail sample. The tracer of another run moves `AsyncLocalStorage` back to where that run began, so `getRequest` of TanStack Start then fails and the dashboard answers 500.
