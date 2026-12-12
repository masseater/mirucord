import { OpenFeature, TypedInMemoryProvider } from "@openfeature/server-sdk";
import { Boolean, Effect } from "effect";

/** @hime5 web.features.ingest-messages.api.ingest-flag-server.ingest-flag */
const INGEST_FLAG = "ingest-enabled";

/** @hime5 web.features.ingest-messages.api.ingest-flag-server.flag-configuration */
const flagConfiguration = {
  [INGEST_FLAG]: {
    variants: { on: true, off: false },
    defaultVariant: "on",
    disabled: false,
  },
} as const;

const ingestEnabled: Effect.Effect<boolean> = Effect.promise(() =>
  OpenFeature.setProviderAndWait(new TypedInMemoryProvider(flagConfiguration)),
).pipe(
  Effect.andThen(Effect.promise(() => OpenFeature.getClient().getBooleanValue(INGEST_FLAG, false))),
);

export const whenIngestEnabled = <Failure, Requirement>(
  work: Effect.Effect<void, Failure, Requirement>,
): Effect.Effect<void, Failure, Requirement> =>
  ingestEnabled.pipe(
    Effect.flatMap((enabled) =>
      Boolean.match(enabled, { onTrue: () => work, onFalse: () => Effect.void }),
    ),
  );
