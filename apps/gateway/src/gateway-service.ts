import { App, Service } from "@alchemy.run/fly";
import { layerWebSocketConstructor } from "@effect/platform-node/NodeSocket";
import { envPrefix, prefix } from "@repo/shared-util-app-name/app-name";
import { ServerHost } from "alchemy/Runtime/ServerHost";
import { Discord, DiscordConfig } from "dfx";
import { DiscordGateway, DiscordLive } from "dfx/gateway";
import { Clock, Config, Effect, Layer, Redacted, Stream } from "effect";
import { FetchHttpClient } from "effect/http";

import { makeDeliver } from "./deliver.ts";
import { mergeJobs, toGatewayJobs } from "./gateway-job.ts";

/** @hime5 gateway.app.gateway-service.gateway-app */
export const GatewayApp = App("MirucordGatewayApp", { name: `${prefix()}gateway-app` });

/** @hime5 gateway.app.gateway-service.bot-token-env */
export const BOT_TOKEN_ENV = "DISCORD_BOT_TOKEN";
/** @hime5 gateway.app.gateway-service.bot-token-secret */
export const BOT_TOKEN_SECRET = `${envPrefix()}${BOT_TOKEN_ENV}`;
/** @hime5 gateway.app.gateway-service.flush-events */
const FLUSH_EVENTS = 1000;
/** @hime5 gateway.app.gateway-service.flush-interval */
const FLUSH_INTERVAL = "5 seconds";
/** @hime5 gateway.app.gateway-service.intents */
const INTENTS =
  Discord.GatewayIntentBits.Guilds +
  Discord.GatewayIntentBits.GuildMembers +
  Discord.GatewayIntentBits.GuildVoiceStates +
  Discord.GatewayIntentBits.GuildMessages +
  Discord.GatewayIntentBits.GuildMessageReactions +
  Discord.GatewayIntentBits.GuildMessagePolls +
  Discord.GatewayIntentBits.MessageContent;

type GatewayJobs = ReturnType<typeof mergeJobs>;

const mergeBatch = (batch: GatewayJobs): Effect.Effect<GatewayJobs> => {
  const merged = mergeJobs(batch);
  return Effect.logInfo("Gateway events merged").pipe(
    Effect.annotateLogs({ events: batch.length, jobs: merged.length }),
    Effect.as(merged),
  );
};

const gatewayLayer = (botToken: string): Layer.Layer<DiscordGateway> => {
  const token = Redacted.make(botToken);
  return DiscordLive.pipe(
    Layer.provide([
      DiscordConfig.layer({ token, gateway: { intents: INTENTS } }),
      FetchHttpClient.layer,
      layerWebSocketConstructor,
    ]),
  );
};

const relayDispatch = (botToken: string): Effect.Effect<void, never, DiscordGateway> =>
  Effect.gen(function* relay() {
    const deliver = yield* makeDeliver(botToken);
    const gateway = yield* DiscordGateway;
    yield* gateway.dispatch.pipe(
      Stream.mapEffect((payload) =>
        Clock.currentTimeMillis.pipe(Effect.map((now) => toGatewayJobs({ payload, now }))),
      ),
      Stream.flattenIterable,
      Stream.groupedWithin(FLUSH_EVENTS, FLUSH_INTERVAL),
      Stream.mapEffect(mergeBatch),
      Stream.flattenIterable,
      Stream.runForEach(deliver),
    );
  }).pipe(Effect.scoped);

const runGateway = (botToken: string): Effect.Effect<never> =>
  Layer.effectDiscard(relayDispatch(botToken)).pipe(
    Layer.provide(gatewayLayer(botToken)),
    Layer.launch,
  );

export class Gateway extends Service<Gateway>()(
  "MirucordGateway",
  {
    app: GatewayApp,
    name: `${prefix()}gateway`,
    main: import.meta.url,
    handler: "Gateway",
    image: "node:26.15.0-slim",
    build: { remote: false },
    region: "nrt",
    services: [],
  },
  Effect.gen(function* gateway() {
    const host = yield* ServerHost;
    yield* host.run(
      Config.Redacted(BOT_TOKEN_SECRET).pipe(
        Effect.orDie,
        Effect.map(Redacted.value),
        Effect.flatMap(runGateway),
      ),
    );
    return {};
  }),
) {}
