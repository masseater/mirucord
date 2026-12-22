import { providers as cloudflareProviders, state } from "@alchemy.run/cloudflare";
import { providers as flyProviders, Secret } from "@alchemy.run/fly";
import { prefix, requireAppPrefix } from "@repo/shared-util-app-name";
import { Stack } from "alchemy";
import { Config, Effect, Layer } from "effect";

import { appIntents, appIntentsProvider } from "./src/app-intents.ts";
import { BOT_TOKEN_ENV, BOT_TOKEN_SECRET, Gateway, GatewayApp } from "./src/gateway-service.ts";

/** @hime5 gateway.alchemy-run.prefix */
const PREFIX = prefix();

/** @hime5 gateway.alchemy-run.cloudflare */
const cloudflare = cloudflareProviders();
/** @hime5 gateway.alchemy-run.fly */
const fly = flyProviders();

export default Stack(
  `${PREFIX}gateway`,
  {
    providers: appIntentsProvider.pipe(Layer.provideMerge(fly), Layer.provideMerge(cloudflare)),
    state: state(),
  },
  Effect.gen(function* stack() {
    yield* Secret("DiscordBotToken", {
      app: GatewayApp,
      name: BOT_TOKEN_SECRET,
      value: yield* Config.Redacted(BOT_TOKEN_ENV),
    });
    yield* appIntents;
    const { appName, region } = yield* Gateway;
    yield* requireAppPrefix;
    return { appName, region };
  }),
);
