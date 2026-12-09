import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/react";

/** @hime5 web.shared.auth.client.auth-client */
export const authClient = createAuthClient({ plugins: [oauthProviderClient()] });
