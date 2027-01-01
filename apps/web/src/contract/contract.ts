import type { dashboardSchemas } from "@repo/dashboard-util-contract";

type Schemas = ReturnType<typeof dashboardSchemas>;

export type ConnectionKey = Schemas["ConnectionKey"]["Type"];

export type ConsentResult = Schemas["ConsentResult"]["Type"];

export type Dashboard = Schemas["Dashboard"]["Type"];

export type DisconnectResult = Schemas["DisconnectResult"]["Type"];

export type DoneResult = Schemas["DoneResult"]["Type"];

export type EraseResult = Schemas["EraseResult"]["Type"];

export type ForumPost = Schemas["ForumPost"]["Type"];

export type ForumPosts = Schemas["ForumPosts"]["Type"];

export type GuildListing = Schemas["GuildListing"]["Type"];

export type GuildPage = Schemas["GuildPage"]["Type"];

export type GuildSettings = Schemas["GuildSettings"]["Type"];

export type Invite = Schemas["Invite"]["Type"];

export type LinkedAccounts = Schemas["LinkedAccounts"]["Type"];

export type LinkedChoice = Schemas["LinkedChoice"]["Type"];

export type ManagedGuild = Schemas["ManagedGuild"]["Type"];

export type PublicConnection = Schemas["PublicConnection"]["Type"];

export type PublishResult = Schemas["PublishResult"]["Type"];

export type PurgeResult = Schemas["PurgeResult"]["Type"];

export type RevokeResult = Schemas["RevokeResult"]["Type"];

export type SettingsCategory = Schemas["SettingsCategory"]["Type"];

export type SettingsChannel = Schemas["SettingsChannel"]["Type"];

export type SignedOut = Schemas["SignedOut"]["Type"];

export type ChannelIngest = Schemas["ChannelIngest"]["Type"];

export type GuildIngest = Schemas["GuildIngest"]["Type"];
