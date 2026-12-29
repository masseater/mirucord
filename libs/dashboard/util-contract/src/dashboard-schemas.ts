import {
  ChannelIngestSchema,
  ConsentDetailSchema,
  ConsentResultSchema,
  EraseResultSchema,
  ForumPostSchema,
  ForumPostsSchema,
  GuildIngestSchema,
  GuildPageSchema,
  GuildSettingsSchema,
  PurgeResultSchema,
  RevokeResultSchema,
  SettingsCategorySchema,
  SettingsChannelSchema,
} from "./guild.ts";
import { InviteSchema } from "./invite.ts";
import {
  ConnectionKeySchema,
  DoneResultSchema,
  LinkedAccountsSchema,
  LinkedChoiceSchema,
  PublicConnectionSchema,
  PublishResultSchema,
} from "./linked-accounts.ts";
import {
  ConnectedAppSchema,
  DashboardSchema,
  DisconnectResultSchema,
  GuildListingSchema,
  ManagedGuildSchema,
  ReadableGuildSchema,
  ReadyDashboardSchema,
} from "./overview.ts";
import { ForbiddenSchema, SignedOutSchema } from "./signed-out.ts";

/** @hime5 dashboard-contract.dashboard-schemas.schemas */
const SCHEMAS = {
  ChannelIngest: ChannelIngestSchema,
  ConnectedApp: ConnectedAppSchema,
  ConnectionKey: ConnectionKeySchema,
  ConsentDetail: ConsentDetailSchema,
  ConsentResult: ConsentResultSchema,
  Dashboard: DashboardSchema,
  DisconnectResult: DisconnectResultSchema,
  DoneResult: DoneResultSchema,
  EraseResult: EraseResultSchema,
  Forbidden: ForbiddenSchema,
  ForumPost: ForumPostSchema,
  ForumPosts: ForumPostsSchema,
  GuildIngest: GuildIngestSchema,
  GuildListing: GuildListingSchema,
  GuildPage: GuildPageSchema,
  GuildSettings: GuildSettingsSchema,
  Invite: InviteSchema,
  LinkedAccounts: LinkedAccountsSchema,
  LinkedChoice: LinkedChoiceSchema,
  ManagedGuild: ManagedGuildSchema,
  PublicConnection: PublicConnectionSchema,
  PublishResult: PublishResultSchema,
  PurgeResult: PurgeResultSchema,
  ReadableGuild: ReadableGuildSchema,
  ReadyDashboard: ReadyDashboardSchema,
  RevokeResult: RevokeResultSchema,
  SettingsCategory: SettingsCategorySchema,
  SettingsChannel: SettingsChannelSchema,
  SignedOut: SignedOutSchema,
} as const;

export const dashboardSchemas = (): typeof SCHEMAS => SCHEMAS;
