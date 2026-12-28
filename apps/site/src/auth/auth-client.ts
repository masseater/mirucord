import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/client";

/** @hime5 site.auth.auth-client.auth-client */
export const authClient = createAuthClient({ plugins: [oauthProviderClient()] });
