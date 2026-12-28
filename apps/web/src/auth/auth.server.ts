import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { mcp } from "@better-auth/mcp";
import { MCP_URL, SITE_ORIGIN } from "@repo/shared-util-site";
import { betterAuth } from "better-auth";
import type { Auth, BetterAuthOptions } from "better-auth";
import { jwt } from "better-auth/plugins";
import { env, waitUntil } from "cloudflare:workers";
import { Function } from "effect";

import {
  account,
  authRelations,
  authDatabase,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthClientResource,
  oauthConsent,
  oauthRefreshToken,
  oauthResource,
  session,
  user,
  verification,
} from "#/db/index.server";

/** @hime5 web.shared.auth.auth-server.auth-options */
export type AuthOptions = BetterAuthOptions & {
  plugins: [ReturnType<typeof jwt>, ReturnType<typeof mcp>];
};

type AuthBindings = Readonly<
  Pick<typeof env, "BETTER_AUTH_SECRET" | "DISCORD_CLIENT_ID" | "DISCORD_CLIENT_SECRET">
>;

/** @hime5 web.shared.auth.auth-server.auth-schema */
const AUTH_SCHEMA = {
  account,
  authRelations,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthClientResource,
  oauthConsent,
  oauthRefreshToken,
  oauthResource,
  session,
  user,
  verification,
};

const ACCOUNT_OPTIONS = { accountLinking: { trustedProviders: ["discord"] } } satisfies Pick<
  BetterAuthOptions,
  "account"
>["account"];

const buildAuth = (bindings: AuthBindings): Auth<AuthOptions> =>
  betterAuth<AuthOptions>({
    baseURL: SITE_ORIGIN,
    database: drizzleAdapter(authDatabase, {
      provider: "sqlite",
      schema: AUTH_SCHEMA,
    }),
    disabledPaths: ["/token"],
    user: { deleteUser: { enabled: true } },
    account: ACCOUNT_OPTIONS,
    socialProviders: {
      discord: {
        clientId: bindings.DISCORD_CLIENT_ID,
        clientSecret: bindings.DISCORD_CLIENT_SECRET,
        disableDefaultScope: true,
        scope: ["identify"],
        mapProfileToUser: (profile) => ({
          name: profile.global_name ?? profile.username,
          email: `${profile.id}@users.discord.invalid`,
          emailVerified: false,
        }),
      },
    },
    plugins: [
      jwt(),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/mcp/consent",
        resource: MCP_URL,
        scopes: ["openid", "profile", "offline_access"],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
      }),
    ],
    secret: bindings.BETTER_AUTH_SECRET,
  });

const authFor = Function.memoize((bindings: AuthBindings): Auth<AuthOptions> => {
  const auth = buildAuth(bindings);
  waitUntil(auth.$context);
  return auth;
});

export const getAuth = (): Auth<AuthOptions> => authFor(env);
