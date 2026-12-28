import { D1, Queues, R2, SecretsStore, Website, Workers } from "@alchemy.run/cloudflare";
import type { InferEnv } from "@alchemy.run/cloudflare";
import { website } from "@r_masseater/plover/stack";
import { appName, prefix, requireAppPrefix } from "@repo/shared-util-app-name";
import { FREE_GUILD_LIMIT, SITE_HOST } from "@repo/shared-util-site";
import { RemovalPolicy, Stack, Stage, makeRandom } from "alchemy";
import { Boolean, Config, Effect, Option, Schema } from "effect";

import { siteRoutes, stackProps, WorkerIssues } from "./src/cloudflare/index.ts";
import { ASSET_HEADERS, RESYNC_CRON, WORKER_PLACEMENT } from "./src/config/index.ts";
import { INGEST_MAX_RETRIES } from "./src/guild-ingest/index.ts";
import type { Dashboard, GuildArchive, NeuronBudget, RequestCounter } from "./src/server/index.ts";

/** @hime5 web.alchemy-run.prefix */
const PREFIX = prefix();

/** @hime5 web.alchemy-run.app-name */
const APP_NAME = appName();

/** @hime5 web.alchemy-run.production-stage */
const PRODUCTION_STAGE = "prod";
/** @hime5 web.alchemy-run.default-max-guilds */
const DEFAULT_MAX_GUILDS = String(FREE_GUILD_LIMIT);
/** @hime5 web.alchemy-run.non-empty-secret */
const NonEmptySecret = Schema.Redacted(Schema.NonEmptyString);
/** @hime5 web.alchemy-run.discord-env */
const discordEnv = Config.all({
  DISCORD_CLIENT_ID: Config.NonEmptyString("DISCORD_CLIENT_ID"),
  DISCORD_CLIENT_SECRET: Config.schema(NonEmptySecret, "DISCORD_CLIENT_SECRET"),
  DISCORD_BOT_TOKEN: Config.schema(NonEmptySecret, "DISCORD_BOT_TOKEN"),
});

/** @hime5 web.alchemy-run.operations-env */
const operationsEnv = Config.all({
  MAX_GUILDS: Config.String("MAX_GUILDS").pipe(Config.withDefault(DEFAULT_MAX_GUILDS)),
  alertWebhook: Config.option(Config.schema(NonEmptySecret, "ALERT_WEBHOOK_URL")),
}).pipe(
  Config.map(({ alertWebhook, ...limits }) => ({
    ...limits,
    ...Option.match(alertWebhook, {
      onNone: () => ({}),
      onSome: (ALERT_WEBHOOK_URL) => ({ ALERT_WEBHOOK_URL }),
    }),
  })),
);

/** @hime5 web.alchemy-run.release-version */
const releaseVersion = Config.option(Config.NonEmptyString("GITHUB_SHA")).pipe(
  Config.map(
    Option.match({
      onNone: () => ({}),
      onSome: (tag) => ({ version: { tag, message: `Deploy ${tag}` } }),
    }),
  ),
);

const mirucordName = (resource: string): Effect.Effect<string, never, Stage> =>
  Effect.gen(function* resourceName() {
    const stage = yield* Stage;
    const name = `${PREFIX}${resource}`;
    return Boolean.match(stage === PRODUCTION_STAGE, {
      onTrue: () => name,
      onFalse: () => `${name}-${stage}`,
    });
  });

/** @hime5 web.alchemy-run.master-key */
const masterKey = Effect.gen(function* masterKey() {
  const store = yield* SecretsStore.Store("Secrets");
  return yield* SecretsStore.Secret("MasterKeySecret", {
    store,
    name: `${PREFIX}master-key`,
    value: yield* makeRandom("MasterKey"),
  });
});

/** @hime5 web.alchemy-run.settings */
const settings = Effect.gen(function* settings() {
  const discord = yield* discordEnv;
  const release = yield* releaseVersion;
  const operations = yield* operationsEnv;
  return { discord, release, operations };
});

/** @hime5 web.alchemy-run.storage */
const storage = Effect.gen(function* storage() {
  const DB = yield* D1.Database("MirucordDb", {
    name: yield* mirucordName("db"),
    primaryLocationHint: "apac",
    migrations: "./drizzle",
  }).pipe(RemovalPolicy.protect());
  const INGEST = yield* Queues.Queue("Ingest", { name: yield* mirucordName("ingest") });
  const searchName = yield* mirucordName("search");
  const SEARCH = yield* R2.Bucket("SearchJapan", {
    name: `${searchName}-japan`,
    locationHint: "apac",
  }).pipe(RemovalPolicy.protect());
  return { DB, INGEST, SEARCH };
});

/** @hime5 web.alchemy-run.site-id */
const SITE_ID = "Site";

/** @hime5 web.alchemy-run.web */
const web = Effect.gen(function* web() {
  const { DB, INGEST, SEARCH } = yield* storage;
  const BETTER_AUTH_SECRET = yield* makeRandom("BetterAuthSecret");
  const MASTER_KEY = yield* masterKey;
  const { discord, release, operations } = yield* settings;
  const worker = yield* Website.Vite("Web", {
    name: yield* mirucordName("web"),
    domain: SITE_HOST,
    main: "src/server/index.ts",
    compatibility: { date: "2026-08-25", flags: ["global_fetch_strictly_public"] },
    logpush: true,
    limits: { cpuMs: 10_000 },
    placement: WORKER_PLACEMENT,
    crons: [RESYNC_CRON],
    assets: { headers: ASSET_HEADERS },
    env: {
      ...discord,
      ...operations,
      BETTER_AUTH_SECRET,
      MASTER_KEY,
      DB,
      INGEST,
      SEARCH,
      SITE: yield* Workers.Worker.ref(SITE_ID),
      GUILD_ARCHIVE: Workers.DurableObject<GuildArchive>("GuildArchive"),
      AI: Workers.AI(),
      VERSION: Workers.VersionMetadata(),
      REQUEST_COUNTER: Workers.DurableObject<RequestCounter>("RequestCounter"),
      NEURON_BUDGET: Workers.DurableObject<NeuronBudget>("NeuronBudget"),
    },
    viteEnvironments: { entry: "ssr", children: ["rsc"] },
    ...release,
  });
  yield* Queues.Consumer("IngestConsumer", {
    queueId: INGEST.queueId,
    scriptName: worker.workerName,
    settings: { batchSize: 10, maxRetries: INGEST_MAX_RETRIES },
  });
  return worker;
});

/** @hime5 web.alchemy-run.site */
const site = Effect.gen(function* site() {
  const target = yield* web;
  return yield* website(SITE_ID, {
    name: yield* mirucordName("site"),
    rootDir: "../site",
    routes: [...siteRoutes()],
    workersDev: false,
    limits: { cpuMs: 1000 },
    env: { DASHBOARD: Workers.WorkerEntrypoint<Dashboard>(target, "Dashboard") },
  });
});

export type WebEnv = InferEnv<typeof web>;

export default Stack(
  APP_NAME,
  stackProps(),
  Effect.gen(function* stack() {
    const { url, workerName, hash } = yield* web;
    yield* WorkerIssues("WorkerIssues", { workerName, deployment: hash });
    const screens = yield* site;
    yield* WorkerIssues("SiteIssues", {
      workerName: screens.workerName,
      deployment: screens.hash,
    });
    yield* requireAppPrefix;
    return { url };
  }),
);
