import { Schema } from "effect";

import { ForbiddenSchema, SignedOutSchema } from "./signed-out.ts";

/** @hime5 dashboard-contract.guild.guild-ingest */
export const GuildIngestSchema = Schema.Literals([
  "awaiting",
  "withdrawing",
  "waiting",
  "backfilling",
  "done",
]);

export const isGuildBusy = ({
  ingest,
}: Readonly<{ ingest: typeof GuildIngestSchema.Type }>): boolean =>
  ingest !== "awaiting" && ingest !== "done";

/** @hime5 dashboard-contract.guild.channel-ingest */
export const ChannelIngestSchema = Schema.Literals([
  "unreadable",
  "awaiting",
  "paused",
  "cleared",
  "waiting",
  "backfilling",
  "done",
]);

/** @hime5 dashboard-contract.guild.settings-category */
export const SettingsCategorySchema = Schema.Struct({ id: Schema.String, name: Schema.String });

/** @hime5 dashboard-contract.guild.channel-fields */
const CHANNEL_FIELDS = {
  id: Schema.String,
  name: Schema.String,
  categoryId: Schema.String,
  ingest: ChannelIngestSchema,
  botPost: Schema.Literals(["allowed", "denied"]),
} as const;

/** @hime5 dashboard-contract.guild.settings-channel */
export const SettingsChannelSchema = Schema.Union([
  Schema.Struct({
    ...CHANNEL_FIELDS,
    kind: Schema.Literals(["text", "announcement", "voice", "stage"]),
  }),
  Schema.Struct({ ...CHANNEL_FIELDS, kind: Schema.Literal("forum"), posts: Schema.Int }),
]);

/** @hime5 dashboard-contract.guild.consent-detail */
export const ConsentDetailSchema = Schema.Union([
  Schema.Struct({ status: Schema.Literal("awaiting") }),
  Schema.Struct({ status: Schema.Literal("withdrawing") }),
  Schema.Struct({
    status: Schema.Literal("granted"),
    grantedBy: Schema.String,
    grantedAt: Schema.Finite,
    noticeChannelId: Schema.String,
  }),
]);

/** @hime5 dashboard-contract.guild.guild-settings */
export const GuildSettingsSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  categories: Schema.Array(SettingsCategorySchema),
  channels: Schema.Array(SettingsChannelSchema),
  consent: ConsentDetailSchema,
  ingest: GuildIngestSchema,
  storedMessages: Schema.Int,
});

/** @hime5 dashboard-contract.guild.guild-page */
export const GuildPageSchema = Schema.Union([
  SignedOutSchema,
  Schema.Struct({ status: Schema.Literal("notManaged") }),
  Schema.Struct({ status: Schema.Literal("ready"), settings: GuildSettingsSchema }),
]);

/** @hime5 dashboard-contract.guild.forum-post */
export const ForumPostSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  ingest: ChannelIngestSchema,
  messages: Schema.Int,
});

/** @hime5 dashboard-contract.guild.forum-posts */
export const ForumPostsSchema = Schema.Union([
  SignedOutSchema,
  ForbiddenSchema,
  Schema.Struct({ status: Schema.Literal("ready"), posts: Schema.Array(ForumPostSchema) }),
]);

/** @hime5 dashboard-contract.guild.consent-result */
export const ConsentResultSchema = Schema.Struct({
  status: Schema.Literals([
    "saved",
    "forbidden",
    "invalid",
    "withdrawing",
    "noticeForbidden",
    "noticeMissing",
    "noticeFailed",
    "signedOut",
  ]),
});

/** @hime5 dashboard-contract.guild.revoke-result */
export const RevokeResultSchema = Schema.Struct({
  status: Schema.Literals(["withdrawing", "forbidden", "signedOut"]),
});

/** @hime5 dashboard-contract.guild.purge-result */
export const PurgeResultSchema = Schema.Struct({
  status: Schema.Literals(["purged", "forbidden", "notPaused", "signedOut"]),
});

/** @hime5 dashboard-contract.guild.erase-result */
export const EraseResultSchema = Schema.Struct({
  status: Schema.Literals(["erased", "notFound", "signedOut"]),
});
