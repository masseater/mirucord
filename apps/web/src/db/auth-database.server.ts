import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

import { authRelations } from "./generated/auth.table.ts";

/** @hime5 web.shared.db.client-server.auth-database */
export const authDatabase = drizzle(env.DB, { relations: authRelations });
