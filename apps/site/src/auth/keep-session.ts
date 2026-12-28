import { Effect, Schema } from "effect";
import { Command, Component } from "effect/ui";

import { attempt } from "#/ui/index.ts";

import { authClient } from "./auth-client.ts";

/** @hime5 site.auth.keep-session.command */
const KeepSession = Command.make("auth/KeepSession", {}, () =>
  attempt(() => authClient.getSession()).pipe(Effect.ignore, Effect.as(Component.noop)),
);

/** @hime5 site.auth.keep-session.kept */
const kept = KeepSession.make({}).pipe(Command.skipOnServer);

/**
 * @hime5 site.auth.keep-session.no-model
 * @stability experimental
 */
export const NoModel = Schema.Struct({});

type Model = typeof NoModel.Type;

/** @stability experimental */
export const keepSession = <Props>(
  step: Component.Init<Model, never, never, Props>,
): Component.InitStep<Model, never, never> => step.set({}).run(kept);
