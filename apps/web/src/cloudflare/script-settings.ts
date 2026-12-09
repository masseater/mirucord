import { CloudflareEnvironment, Credentials } from "@alchemy.run/cloudflare";
import { Effect, Match, Option, Redacted, Schema } from "effect";
import type { Context } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClientError } from "effect/http";

/** @hime5 web.shared.cloudflare.script-settings.not-found */
const NOT_FOUND = 404;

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

/** @hime5 web.shared.cloudflare.script-settings.issues-setting */
const IssuesSetting = Schema.NullOr(Schema.Struct({ enabled: Schema.Boolean }));

/** @hime5 web.shared.cloudflare.script-settings.observability */
const Observability = Schema.StructWithRest(
  Schema.Struct({ issues: Schema.optional(IssuesSetting) }),
  [Schema.Record(Schema.String, Schema.Unknown)],
);

/** @hime5 web.shared.cloudflare.script-settings.observability-setting */
const ObservabilitySetting = Observability.pipe(Schema.NullOr, Schema.optional);

/** @hime5 web.shared.cloudflare.script-settings.script-settings */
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

/** @internal */
export const setWorkerIssues = (
  workerName: string,
  enabled: boolean,
): Effect.Effect<
  void,
  | HttpClientError.HttpClientError
  | Schema.SchemaError
  | Effect.Error<Context.Service.Shape<typeof Credentials>>,
  CloudflareEnvironment | Credentials | HttpClient.HttpClient
> =>
  observeScriptSettings(workerName).pipe(
    Effect.map(Option.filter((observability) => issuesEnabled(observability) !== enabled)),
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.void,
        onSome: (observability) => patchIssues(workerName, observability, enabled),
      }),
    ),
  );
