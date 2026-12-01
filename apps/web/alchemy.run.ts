import {
  CloudflareEnvironment,
  Credentials,
  D1,
  Queues,
  R2,
  Rum,
  SecretsStore,
  Website,
  Workers,
  providers,
  state,
} from "@alchemy.run/cloudflare";
import type { InferEnv } from "@alchemy.run/cloudflare";
import { withWorkersTracing } from "@r_masseater/masseater-utils/workers-tracing/alchemy";
import { APP_NAME, PREFIX, requireAppPrefix } from "@repo/shared-util-app-name";
import { AdoptPolicy, RemovalPolicy, Resource, Stack, Stage, makeRandom } from "alchemy";
import { succeed as succeedProvider } from "alchemy/Provider";
import { Boolean, Config, Effect, Layer, Match, Option, Redacted, Schema } from "effect";
import type { Context } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClientError } from "effect/http";

import type { GuildArchive, NeuronBudget, RequestCounter } from "./src/app/server/index.ts";
import { INGEST_MAX_RETRIES } from "./src/features/ingest-messages/index.ts";
import {
  FREE_GUILD_LIMIT,
  RESYNC_CRON,
  SITE_HOST,
  WORKER_PLACEMENT,
} from "./src/shared/config/index.ts";

const PRODUCTION_STAGE = "prod";
const NOT_FOUND = 404;
const DEFAULT_MAX_GUILDS = String(FREE_GUILD_LIMIT);
const WORKER_ISSUES = "Mirucord.WorkerIssues";
const NonEmptySecret = Schema.Redacted(Schema.NonEmptyString);
const discordEnv = Config.all({
  DISCORD_CLIENT_ID: Config.NonEmptyString("DISCORD_CLIENT_ID"),
  DISCORD_CLIENT_SECRET: Config.schema(NonEmptySecret, "DISCORD_CLIENT_SECRET"),
  DISCORD_BOT_TOKEN: Config.schema(NonEmptySecret, "DISCORD_BOT_TOKEN"),
});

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

type WorkerIssuesResource = Resource<
  typeof WORKER_ISSUES,
  Readonly<{ workerName: string; deployment: Effect.Success<typeof web>["hash"] }>,
  Readonly<{ accountId: string; workerName: string }>
>;

const WorkerIssues = Resource<WorkerIssuesResource>(WORKER_ISSUES);

type CloudflareCredentials = Effect.Success<Context.Service.Shape<typeof Credentials>>;
type CredentialsError = Effect.Error<Context.Service.Shape<typeof Credentials>>;
type ScriptSettingsCall<Value> = Effect.Effect<
  Value,
  HttpClientError.HttpClientError | Schema.SchemaError | CredentialsError,
  CloudflareEnvironment | Credentials | HttpClient.HttpClient
>;

const authHeaders = Match.type<CloudflareCredentials>().pipe(
  Match.discriminatorsExhaustive("type")({
    apiKey: ({ apiKey, email }) => ({
      "X-Auth-Key": Redacted.value(apiKey),
      "X-Auth-Email": email,
    }),
    apiToken: ({ apiToken }) => ({ Authorization: `Bearer ${Redacted.value(apiToken)}` }),
    oauth: ({ accessToken }) => ({ Authorization: `Bearer ${Redacted.value(accessToken)}` }),
  }),
);

const IssuesSetting = Schema.NullOr(Schema.Struct({ enabled: Schema.Boolean }));

const Observability = Schema.StructWithRest(
  Schema.Struct({ issues: Schema.optional(IssuesSetting) }),
  [Schema.Record(Schema.String, Schema.Unknown)],
);

const ObservabilitySetting = Observability.pipe(Schema.NullOr, Schema.optional);

const ScriptSettings = Schema.Struct({
  result: Schema.Struct({ observability: ObservabilitySetting }),
});

type ObservedObservability = typeof Observability.Type;

const issuesEnabled = ({ issues }: ObservedObservability): boolean =>
  Option.fromNullishOr(issues).pipe(Option.exists(({ enabled }) => enabled));

const scriptSettingsTarget = Effect.fn("scriptSettingsTarget")(function* scriptSettingsTarget(
  workerName: string,
) {
  const { accountId } = yield* yield* CloudflareEnvironment;
  const credentials = yield* yield* Credentials;
  const script = encodeURIComponent(workerName);
  return {
    url: `${credentials.apiBaseUrl}/accounts/${accountId}/workers/scripts/${script}/script-settings`,
    headers: authHeaders(credentials),
  };
});

const sendScriptSettings = Effect.fn("sendScriptSettings")(function* sendScriptSettings(
  workerName: string,
  build: (url: string) => HttpClientRequest.HttpClientRequest,
) {
  const { url, headers } = yield* scriptSettingsTarget(workerName);
  const client = yield* HttpClient.HttpClient;
  return yield* client.execute(build(url).pipe(HttpClientRequest.setHeaders(headers)));
});

const observeScriptSettings = (
  workerName: string,
): ScriptSettingsCall<Option.Option<ObservedObservability>> =>
  sendScriptSettings(workerName, HttpClientRequest.get).pipe(
    Effect.flatMap((response) =>
      Match.value(response.status).pipe(
        Match.when(NOT_FOUND, () => Effect.succeedNone),
        Match.orElse(() =>
          HttpClientResponse.filterStatusOk(response).pipe(
            Effect.flatMap(HttpClientResponse.schemaBodyJson(ScriptSettings)),
            Effect.map(({ result }) => result.observability ?? {}),
            Effect.asSome,
          ),
        ),
      ),
    ),
  );

const patchIssues = (
  workerName: string,
  observability: ObservedObservability,
  enabled: boolean,
): ScriptSettingsCall<void> =>
  sendScriptSettings(workerName, (url) =>
    HttpClientRequest.patch(url).pipe(
      HttpClientRequest.bodyJsonUnsafe({
        observability: { ...observability, issues: { enabled } },
      }),
    ),
  ).pipe(Effect.flatMap(HttpClientResponse.filterStatusOk), Effect.asVoid);

const setWorkerIssues = (workerName: string, enabled: boolean): ScriptSettingsCall<void> =>
  observeScriptSettings(workerName).pipe(
    Effect.map(Option.filter((observability) => issuesEnabled(observability) !== enabled)),
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.void,
        onSome: (observability) => patchIssues(workerName, observability, enabled),
      }),
    ),
  );

const workerIssuesProvider = succeedProvider(WorkerIssues, {
  diff: () => Effect.succeed({ action: "update" } as const),
  reconcile: ({ news }) =>
    setWorkerIssues(news.workerName, true).pipe(
      Effect.andThen(CloudflareEnvironment),
      Effect.flatten,
      Effect.map(({ accountId }) => ({ accountId, workerName: news.workerName })),
    ),
  delete: ({ output }) => setWorkerIssues(output.workerName, false),
});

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

const masterKey = Effect.gen(function* masterKey() {
  const store = yield* SecretsStore.Store("Secrets");
  return yield* SecretsStore.Secret("MasterKeySecret", {
    store,
    name: `${PREFIX}master-key`,
    value: yield* makeRandom("MasterKey"),
  });
});

const settings = Effect.gen(function* settings() {
  const discord = yield* discordEnv;
  const release = yield* releaseVersion;
  const operations = yield* operationsEnv;
  return { discord, release, operations };
});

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

const webAnalytics = Effect.gen(function* webAnalytics() {
  if ((yield* Stage) === PRODUCTION_STAGE) {
    return yield* Rum.Site("WebAnalytics", { host: SITE_HOST }).pipe(
      AdoptPolicy.adopt(true),
      RemovalPolicy.protect(),
    );
  }
  return Rum.Site.lookup({ host: SITE_HOST });
});

const web = Effect.gen(function* web() {
  const { DB, INGEST, SEARCH } = yield* storage;
  const { siteToken: CF_BEACON_TOKEN } = yield* webAnalytics;
  const BETTER_AUTH_SECRET = yield* makeRandom("BetterAuthSecret");
  const MASTER_KEY = yield* masterKey;
  const { discord, release, operations } = yield* settings;
  const site = yield* Website.Vite("Web", {
    name: yield* mirucordName("web"),
    domain: SITE_HOST,
    main: "src/app/server/index.ts",
    compatibility: { date: "2026-08-25", flags: ["global_fetch_strictly_public"] },
    logpush: true,
    limits: { cpuMs: 10_000 },
    placement: WORKER_PLACEMENT,
    crons: [RESYNC_CRON],
    env: {
      ...discord,
      ...operations,
      BETTER_AUTH_SECRET,
      CF_BEACON_TOKEN,
      MASTER_KEY,
      DB,
      INGEST,
      SEARCH,
      GUILD_ARCHIVE: Workers.DurableObject<GuildArchive>("GuildArchive"),
      AI: Workers.AI(),
      VERSION: Workers.VersionMetadata(),
      REQUEST_COUNTER: Workers.DurableObject<RequestCounter>("RequestCounter"),
      NEURON_BUDGET: Workers.DurableObject<NeuronBudget>("NeuronBudget"),
    },
    observability: {
      enabled: true,
      traces: { enabled: true, persist: true, destinations: ["masseater-dev-traces"] },
    },
    viteEnvironments: { entry: "ssr", children: ["rsc"] },
    ...release,
  });
  yield* Queues.Consumer("IngestConsumer", {
    queueId: INGEST.queueId,
    scriptName: site.workerName,
    settings: { batchSize: 10, maxRetries: INGEST_MAX_RETRIES },
  });
  return site;
});

const tracedProviders = withWorkersTracing({ destinations: ["masseater-dev-traces"] })(providers());

const stackProviders = workerIssuesProvider.pipe(Layer.provideMerge(tracedProviders));

export type WebEnv = InferEnv<typeof web>;

export default Stack(
  APP_NAME,
  {
    providers: stackProviders,
    state: state(),
  },
  Effect.gen(function* stack() {
    const { url, workerName, hash } = yield* web;
    yield* WorkerIssues("WorkerIssues", { workerName, deployment: hash });
    yield* requireAppPrefix;
    return { url };
  }),
);
