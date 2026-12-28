import { AsyncLocalStorage } from "node:async_hooks";

import {
  CurrentTailSampleBuffer,
  runner,
  verifyMarkerIn,
  withTailSampling,
} from "@r_masseater/workers-otel/workers-tracing/effect";
import type { formatWideEvent } from "@r_masseater/workers-otel/workers-tracing/effect";
import { prefix } from "@repo/shared-util-app-name/app-name";
import { DurableObject } from "cloudflare:workers";
import { Effect, Layer, Option, References, pipe } from "effect";
import type { Logger } from "effect";

import { databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";

type Run<Services> = ReturnType<typeof runner<Services, never>>;

type TailSampleBuffer = Option.Option.Value<Effect.Success<typeof CurrentTailSampleBuffer>>;

type WideEvent = ReturnType<typeof formatWideEvent>;

/** @hime5 web.shared.observability.index-server.worker-service */
const WORKER_SERVICE = `${prefix()}web`;

/** @hime5 web.shared.observability.index-server.every-run */
const EVERY_RUN = 1;

/** @hime5 web.shared.observability.index-server.active-tail-sample */
interface ActiveTailSample {
  readonly buffer: Option.Option<TailSampleBuffer>;
  readonly loggers: ReadonlySet<Logger.Logger<unknown, unknown>>;
}

declare global {
  var mirucordActiveTailSample: AsyncLocalStorage<ActiveTailSample> | undefined;
}

globalThis.mirucordActiveTailSample ??= new AsyncLocalStorage<ActiveTailSample>();

/** @hime5 web.shared.observability.index-server.active-sampling */
const activeSampling = globalThis.mirucordActiveTailSample;

const recordInto =
  (buffer: Option.Option<TailSampleBuffer>) =>
  ({ logs, spans }: WideEvent): void => {
    for (const active of Option.toArray(buffer)) {
      for (const entry of logs) {
        active.recordLog(entry);
      }
      for (const summary of spans) {
        active.recordSpan(summary);
      }
    }
  };

const attachActiveSampling = <Success, Failure, Requirements>(
  effect: Effect.Effect<Success, Failure, Requirements>,
): Effect.Effect<Success, Failure, Requirements> =>
  Option.match(Option.fromUndefinedOr(activeSampling.getStore()), {
    onNone: () => effect,
    onSome: ({ buffer, loggers }) =>
      effect.pipe(
        Effect.provideService(References.CurrentLoggers, loggers),
        withTailSampling({
          service: WORKER_SERVICE,
          tailSampleRate: EVERY_RUN,
          onFlush: recordInto(buffer),
        }),
      ),
  });

/** @hime5 web.shared.observability.index-server.base-run */
const baseRun = runner(databaseLayer);

export const runTraced: Run<Database> = (effect) => pipe(effect, attachActiveSampling, baseRun);

export const tracedWith = <Services>(services: Layer.Layer<Services>): Run<Database | Services> => {
  const runWith = runner(Layer.mergeAll(databaseLayer, services));
  return (effect) => pipe(effect, attachActiveSampling, runWith);
};

const sampled = <Value>(
  labels: Omit<Parameters<typeof withTailSampling>[0], "service">,
  effect: Effect.Effect<Value, never, Database>,
): Promise<Value> =>
  Effect.gen(function* sampledRun() {
    const buffer = yield* CurrentTailSampleBuffer;
    const loggers = yield* References.CurrentLoggers;
    return yield* Effect.promise(() =>
      activeSampling.run({ buffer, loggers }, () => baseRun(effect)),
    );
  }).pipe(withTailSampling({ service: WORKER_SERVICE, ...labels }), baseRun);

export const runSampledRequest = (
  request: Request,
  respond: Effect.Effect<Response, never, Database>,
): Promise<Response> =>
  sampled(
    {
      method: request.method,
      route: new URL(request.url).pathname,
      verifyMarker: verifyMarkerIn((name) => request.headers.get(name)),
    },
    respond,
  );

export const runSampledCall = <Value>(
  method: string,
  effect: Effect.Effect<Value, never, Database>,
): Promise<Value> => sampled({ method: "RPC", route: method }, effect);

export abstract class TracedDurableObject extends DurableObject {
  protected readonly traced = runTraced;
}
