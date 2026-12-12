import { getRequest } from "@tanstack/react-start/server";
import { Cause, Effect, Option } from "effect";

import { signedInUser } from "#/auth/index.server";
import type { SignedInUser } from "#/auth/index.server";
import type { Database } from "#/db/index.server";

/** @hime5 web.shared.dashboard.dashboard-server.signed-out */
export type SignedOut = Readonly<{ status: "signedOut" }>;

const SIGNED_OUT: SignedOut = { status: "signedOut" };

export const withSignedInAccount = <Value, Failure>(
  use: (user: SignedInUser) => Effect.Effect<Value, Failure, Database>,
): Effect.Effect<Value | SignedOut, Failure, Database> =>
  Effect.sync(getRequest).pipe(
    Effect.flatMap(signedInUser),
    Effect.flatMap((user): Effect.Effect<Value | SignedOut, Failure, Database> =>
      Option.match(user, {
        onNone: () => Effect.succeed(SIGNED_OUT),
        onSome: use,
      }),
    ),
    Effect.tapCause((cause) =>
      Effect.logError("Dashboard request failed").pipe(
        Effect.annotateLogs({ cause: Cause.pretty(cause) }),
      ),
    ),
  );

export const withSignedInUser = <Value, Failure>(
  use: (userId: string) => Effect.Effect<Value, Failure, Database>,
): Effect.Effect<Value | SignedOut, Failure, Database> =>
  withSignedInAccount(({ discordUserId }) => use(discordUserId));
