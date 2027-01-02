import { DASHBOARD_PATH } from "@repo/shared-util-site";
import { Effect } from "effect";

import { attempt } from "#/ui/index.ts";
import type { AttemptFailed } from "#/ui/index.ts";

import { authClient } from "./auth-client.ts";
import { leavingButton } from "./leaving-button.ts";
import { messages } from "./messages.ts";

const { text } = messages;

/** @hime5 site.auth.buttons.fetch-options */
const fetchOptions = { throw: true } as const;

/** @hime5 site.auth.buttons.provider */
const provider = "discord";

/** @hime5 site.auth.buttons.landing */
const LANDING = "/";

/** @hime5 site.auth.buttons.open-landing */
const openLanding = Effect.sync(() => {
  globalThis.location.assign(LANDING);
});

const signInTo = (callbackURL: string | undefined): Effect.Effect<void, AttemptFailed> =>
  attempt(() => authClient.signIn.social({ provider, callbackURL, fetchOptions })).pipe(
    Effect.asVoid,
  );

/** @stability experimental */
export const DiscordSignIn = leavingButton("DiscordSignIn", {
  label: () => text("signIn"),
  failed: () => text("signInFailed"),
  variant: "solid",
  leave: signInTo,
});

/** @stability experimental */
export const SignInAgain = leavingButton("SignInAgain", {
  label: () => text("signIn"),
  failed: () => text("signInFailed"),
  variant: "solid",
  leave: () => signInTo(globalThis.location.pathname),
});

/** @stability experimental */
export const SignOut = leavingButton("SignOut", {
  label: () => text("signOut"),
  failed: () => text("signOutFailed"),
  variant: "outline",
  leave: () =>
    attempt(() => authClient.signOut({ fetchOptions })).pipe(Effect.andThen(openLanding)),
});

/**
 * @hime5 site.auth.buttons.delete-account
 * @stability experimental
 */
export const deleteAccount = attempt(() => authClient.deleteUser({ fetchOptions })).pipe(
  Effect.andThen(openLanding),
);

/** @hime5 site.auth.buttons.link-connections */
const linkConnections = attempt(() =>
  authClient.linkSocial({
    provider,
    scopes: ["connections"],
    callbackURL: DASHBOARD_PATH,
    fetchOptions,
  }),
).pipe(Effect.asVoid);

/** @stability experimental */
export const LoadConnections = leavingButton("LoadConnections", {
  label: () => text("load"),
  failed: () => text("linkFailed"),
  variant: "solid",
  leave: () => linkConnections,
});

/** @stability experimental */
export const ReloadConnections = leavingButton("ReloadConnections", {
  label: () => text("reload"),
  failed: () => text("linkFailed"),
  variant: "outline",
  leave: () => linkConnections,
});
