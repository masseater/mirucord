import { DiscordMemberSchema, DiscordMessageSchema } from "@repo/shared-util-discord";
import { Schema } from "effect";

/** @hime5 util-gateway-contract.gateway-job-schema.message-ids-schema */
const MessageIdsSchema = Schema.NonEmptyArray(Schema.String);

/** @hime5 util-gateway-contract.gateway-job-schema.refresh-job-schema */
const RefreshJobSchema = Schema.Struct({
  kind: Schema.Literal("refresh"),
  guildId: Schema.String,
  channelId: Schema.String,
  messageIds: MessageIdsSchema,
});

/** @hime5 util-gateway-contract.gateway-job-schema.forget-job-schema */
const ForgetJobSchema = Schema.Struct({
  kind: Schema.Literal("forget"),
  guildId: Schema.String,
  channelId: Schema.String,
  messageIds: MessageIdsSchema,
});

/** @hime5 util-gateway-contract.gateway-job-schema.store-job-schema */
const StoreJobSchema = Schema.Struct({
  kind: Schema.Literal("store"),
  guildId: Schema.String,
  channelId: Schema.String,
  messages: Schema.NonEmptyArray(DiscordMessageSchema),
});

/** @hime5 util-gateway-contract.gateway-job-schema.join-job-schema */
const JoinJobSchema = Schema.Struct({
  kind: Schema.Literal("join"),
  guildId: Schema.String,
});

/** @hime5 util-gateway-contract.gateway-job-schema.sync-job-schema */
const SyncJobSchema = Schema.Struct({
  kind: Schema.Literal("sync"),
  guildId: Schema.String,
});

/** @hime5 util-gateway-contract.gateway-job-schema.leave-job-schema */
const LeaveJobSchema = Schema.Struct({
  kind: Schema.Literal("leave"),
  guildId: Schema.String,
});

/** @hime5 util-gateway-contract.gateway-job-schema.members-job-schema */
const MembersJobSchema = Schema.Struct({
  kind: Schema.Literal("members"),
  guildId: Schema.String,
  members: Schema.NonEmptyArray(DiscordMemberSchema),
});

/** @hime5 util-gateway-contract.gateway-job-schema.depart-job-schema */
const DepartJobSchema = Schema.Struct({
  kind: Schema.Literal("depart"),
  guildId: Schema.String,
  userIds: Schema.NonEmptyArray(Schema.String),
});

/** @hime5 util-gateway-contract.gateway-job-schema.voice-change-schema */
const VoiceChangeSchema = Schema.Struct({
  userId: Schema.String,
  channelId: Schema.NullOr(Schema.String),
  at: Schema.Finite,
});

/** @hime5 util-gateway-contract.gateway-job-schema.voice-job-schema */
const VoiceJobSchema = Schema.Struct({
  kind: Schema.Literal("voice"),
  guildId: Schema.String,
  changes: Schema.NonEmptyArray(VoiceChangeSchema),
});

/** @hime5 util-gateway-contract.gateway-job-schema.voice-snapshot-job-schema */
const VoiceSnapshotJobSchema = Schema.Struct({
  kind: Schema.Literal("voiceSnapshot"),
  guildId: Schema.String,
  at: Schema.Finite,
  present: Schema.Array(Schema.Struct({ userId: Schema.String, channelId: Schema.String })),
});

/** @hime5 util-gateway-contract.gateway-job-schema.reaction-target */
const ReactionTarget = {
  channelId: Schema.String,
  messageId: Schema.String,
  at: Schema.Finite,
};

/** @hime5 util-gateway-contract.gateway-job-schema.reaction-change-schema */
const ReactionChangeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("add"),
    ...ReactionTarget,
    userId: Schema.String,
    messageAuthorId: Schema.NullOr(Schema.String),
    emoji: Schema.String,
    burst: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("remove"),
    ...ReactionTarget,
    userId: Schema.String,
    emoji: Schema.String,
    burst: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("clear"),
    ...ReactionTarget,
    emoji: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literals(["vote", "unvote"]),
    ...ReactionTarget,
    userId: Schema.String,
    answerId: Schema.Int,
  }),
]);

/** @hime5 util-gateway-contract.gateway-job-schema.reactions-job-schema */
const ReactionsJobSchema = Schema.Struct({
  kind: Schema.Literal("reactions"),
  guildId: Schema.String,
  changes: Schema.NonEmptyArray(ReactionChangeSchema),
});

/** @hime5 util-gateway-contract.gateway-job-schema.resync-job-schema */
const ResyncJobSchema = Schema.Struct({ kind: Schema.Literal("resync") });

/** @hime5 util-gateway-contract.gateway-job-schema.gateway-job-schema */
export const GatewayJobSchema = Schema.Union([
  StoreJobSchema,
  RefreshJobSchema,
  ForgetJobSchema,
  JoinJobSchema,
  SyncJobSchema,
  LeaveJobSchema,
  MembersJobSchema,
  DepartJobSchema,
  VoiceJobSchema,
  VoiceSnapshotJobSchema,
  ReactionsJobSchema,
  ResyncJobSchema,
]);

export type GatewayJob = typeof GatewayJobSchema.Type;

export type RefreshJob = typeof RefreshJobSchema.Type;

export type ForgetJob = typeof ForgetJobSchema.Type;

export type StoreJob = typeof StoreJobSchema.Type;

export type MembersJob = typeof MembersJobSchema.Type;

export type DepartJob = typeof DepartJobSchema.Type;

export type VoiceJob = typeof VoiceJobSchema.Type;

export type VoiceSnapshotJob = typeof VoiceSnapshotJobSchema.Type;

export type VoiceChange = typeof VoiceChangeSchema.Type;

export type ReactionsJob = typeof ReactionsJobSchema.Type;

export type ReactionChange = typeof ReactionChangeSchema.Type;
