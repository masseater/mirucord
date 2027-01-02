import { Schema } from "effect";

import { ForbiddenSchema, SignedOutSchema } from "./signed-out.ts";

/** @hime5 dashboard-contract.guild.guild-ingest */
const GUILD_INGEST = {
  awaiting: "awaiting",
  withdrawing: "withdrawing",
  waiting: "waiting",
  backfilling: "backfilling",
  done: "done",
} as const;

export const GuildIngestSchema = Schema.Literals([
  GUILD_INGEST.awaiting,
  GUILD_INGEST.withdrawing,
  GUILD_INGEST.waiting,
  GUILD_INGEST.backfilling,
  GUILD_INGEST.done,
]);

export const isGuildBusy = ({
  ingest,
}: Readonly<{ ingest: typeof GuildIngestSchema.Type }>): boolean =>
  ingest !== GUILD_INGEST.awaiting && ingest !== GUILD_INGEST.done;

/** @hime5 dashboard-contract.guild.listed-guild */
type ListedGuild = Readonly<{ ingest: typeof GuildIngestSchema.Type }>;

export const isGuildAwaiting = ({ ingest }: ListedGuild): boolean =>
  ingest === GUILD_INGEST.awaiting;

export const isGuildWithdrawing = ({ ingest }: ListedGuild): boolean =>
  ingest === GUILD_INGEST.withdrawing;

export const isGuildCollecting = ({ ingest }: ListedGuild): boolean =>
  ingest === GUILD_INGEST.waiting || ingest === GUILD_INGEST.backfilling;

export const ingestBeforeConsent = (): typeof GUILD_INGEST.awaiting => GUILD_INGEST.awaiting;

/** @hime5 dashboard-contract.guild.channel-ingest */
const CHANNEL_INGEST = {
  unreadable: "unreadable",
  awaiting: "awaiting",
  paused: "paused",
  cleared: "cleared",
  waiting: "waiting",
  backfilling: "backfilling",
  done: "done",
} as const;

export const ChannelIngestSchema = Schema.Literals([
  CHANNEL_INGEST.unreadable,
  CHANNEL_INGEST.awaiting,
  CHANNEL_INGEST.paused,
  CHANNEL_INGEST.cleared,
  CHANNEL_INGEST.waiting,
  CHANNEL_INGEST.backfilling,
  CHANNEL_INGEST.done,
]);

/** @hime5 dashboard-contract.guild.listed-channel */
type ListedChannel = Readonly<{ ingest: typeof ChannelIngestSchema.Type }>;

export const isChannelAwaiting = ({ ingest }: ListedChannel): boolean =>
  ingest === CHANNEL_INGEST.awaiting;

export const isChannelReadable = ({ ingest }: ListedChannel): boolean =>
  ingest !== CHANNEL_INGEST.unreadable;

export const isChannelPaused = ({ ingest }: ListedChannel): boolean =>
  ingest === CHANNEL_INGEST.paused;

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
