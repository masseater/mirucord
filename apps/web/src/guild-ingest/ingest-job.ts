import { Schema } from "effect";

/** @hime5 web.shared.guild-ingest.ingest-job.ingest-max-retries */
export const INGEST_MAX_RETRIES = 5;

/** @hime5 web.shared.guild-ingest.ingest-job.ingest-job-schema */
const IngestJobSchema = Schema.Struct({
  guildId: Schema.String,
  channelId: Schema.String,
  resumeBefore: Schema.optionalKey(Schema.String),
});

/** @hime5 web.shared.guild-ingest.ingest-job.withdraw-job-schema */
const WithdrawJobSchema = Schema.Struct({
  kind: Schema.Literal("withdraw"),
  guildId: Schema.String,
});

/** @hime5 web.shared.guild-ingest.ingest-job.migrate-job-schema */
const MigrateJobSchema = Schema.Struct({ kind: Schema.Literal("migrate") });

/** @hime5 web.shared.guild-ingest.ingest-job.catch-up-job-schema */
const CatchUpJobSchema = Schema.Struct({
  kind: Schema.Literal("catchUp"),
  guildId: Schema.String,
});

/** @hime5 web.shared.guild-ingest.ingest-job.members-job-schema */
const MembersJobSchema = Schema.Struct({
  kind: Schema.Literal("members"),
  guildId: Schema.String,
});

/** @hime5 web.shared.guild-ingest.ingest-job.queue-job-schema */
export const QueueJobSchema = Schema.Union([
  WithdrawJobSchema,
  MigrateJobSchema,
  CatchUpJobSchema,
  MembersJobSchema,
  IngestJobSchema,
]);

export type IngestJob = typeof IngestJobSchema.Type;

export type QueueJob = typeof QueueJobSchema.Type;
