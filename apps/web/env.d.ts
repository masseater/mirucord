import type { D1Database } from "@cloudflare/workers-types";

import type { WebEnv } from "./alchemy.run.ts";

type BoundEnv = Omit<WebEnv, "MASTER_KEY" | "DB" | "SITE"> &
  Readonly<{
    DB: D1Database;
    SITE: Readonly<{ fetch: (request: Request) => Promise<Response> }>;
    MASTER_KEY: SecretsStoreSecret;
    MASTER_KEY_PREVIOUS?: SecretsStoreSecret;
  }>;

declare module "cloudflare:workers" {
  namespace Cloudflare {
    interface Env extends BoundEnv {}
  }
}
