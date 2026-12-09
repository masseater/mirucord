import { Cause, Effect, Exit, Option, Schema } from "effect";

import { alertOperators } from "#/features/ingest-messages/api/alert-operators.server";
import { ingestChannel } from "#/features/ingest-messages/api/ingest-channel.server";
import { migrateMessages } from "#/features/ingest-messages/api/migrate-messages.server";
import { catchUpGuild } from "#/features/ingest-messages/api/resync.server";
import { syncMembers } from "#/features/ingest-messages/api/store-members.server";
import { INGEST_MAX_RETRIES, QueueJobSchema } from "#/shared/guild-ingest";
import type { QueueJob } from "#/shared/guild-ingest";
import { abandonWithdrawal, withdrawGuild } from "#/shared/guild-ingest/withdraw-guild.server";
import type { GuildDataRemainsError } from "#/shared/guild-ingest/withdraw-guild.server";

/** @hime5 web.features.ingest-messages.api.ingest-queue-server.queue-delivery */
export type QueueDelivery = Readonly<{
  body: unknown;
  attempts: number;
  ack: () => void;
  retry: () => void;
}>;

const decodeJob = Schema.decodeUnknownEffect(QueueJobSchema);
const encodeBody = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
/** @hime5 web.features.ingest-messages.api.ingest-queue-server.unencodable-body */
const UNENCODABLE_BODY = "(body is not JSON)";

/** @hime5 web.features.ingest-messages.api.ingest-queue-server.job-error */
type JobError = Effect.Error<ReturnType<typeof ingestChannel>> | GuildDataRemainsError;

const runJob = (job: QueueJob): Effect.Effect<void, JobError> => {
  if (!("kind" in job)) {
    return ingestChannel(job);
  }
  if (job.kind === "migrate") {
    return migrateMessages;
  }
  if (job.kind === "catchUp") {
    return catchUpGuild(job.guildId);
  }
  if (job.kind === "members") {
    return syncMembers(job.guildId);
  }
  return withdrawGuild(job.guildId);
};

const undoJob = (job: QueueJob): Effect.Effect<void> => {
  if ("kind" in job && job.kind === "withdraw") {
    return abandonWithdrawal(job.guildId);
  }
  return Effect.void;
};

const undoDelivery = (body: unknown): Effect.Effect<void> =>
  decodeJob(body).pipe(Effect.flatMap(undoJob), Effect.ignore);

const giveUpOrRetry = (delivery: QueueDelivery, cause: Cause.Cause<unknown>): Effect.Effect<void> =>
  Option.match(
    Option.liftPredicate(delivery, ({ attempts }) => attempts > INGEST_MAX_RETRIES),
    {
      onNone: () => Effect.logWarning("Queue job failed; retrying"),
      onSome: ({ body }) =>
        encodeBody(body).pipe(
          Effect.orElseSucceed(() => UNENCODABLE_BODY),
          Effect.flatMap((text) => alertOperators(`Queue job gave up after retries: ${text}`)),
          Effect.andThen(undoDelivery(body)),
        ),
    },
  ).pipe(
    Effect.annotateLogs({
      job: delivery.body,
      attempts: delivery.attempts,
      cause: Cause.pretty(cause),
    }),
  );

const processDelivery = (delivery: QueueDelivery): Effect.Effect<void> =>
  decodeJob(delivery.body).pipe(
    Effect.flatMap(runJob),
    Effect.exit,
    Effect.flatMap((exit) =>
      Exit.match(exit, {
        onSuccess: () =>
          Effect.sync(() => {
            delivery.ack();
          }),
        onFailure: (cause) =>
          giveUpOrRetry(delivery, cause).pipe(
            Effect.andThen(
              Effect.sync(() => {
                delivery.retry();
              }),
            ),
          ),
      }),
    ),
  );

export const ingestDeliveries = (deliveries: readonly QueueDelivery[]): Effect.Effect<void> =>
  Effect.forEach(deliveries, processDelivery, { concurrency: 1, discard: true });
