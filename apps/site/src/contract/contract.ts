import type { dashboardSchemas } from "@repo/dashboard-util-contract";

type Schemas = ReturnType<typeof dashboardSchemas>;

export type ChannelIngest = Schemas["ChannelIngest"]["Type"];

export type ConnectedApp = Schemas["ConnectedApp"]["Type"];

export type ConnectionKey = Schemas["ConnectionKey"]["Type"];

export type Dashboard = Schemas["Dashboard"]["Type"];

export type ForumPost = Schemas["ForumPost"]["Type"];

export type ForumPosts = Schemas["ForumPosts"]["Type"];

export type GuildIngest = Schemas["GuildIngest"]["Type"];

export type GuildListing = Schemas["GuildListing"]["Type"];

export type GuildPage = Schemas["GuildPage"]["Type"];

export type GuildSettings = Schemas["GuildSettings"]["Type"];

export type LinkedAccounts = Schemas["LinkedAccounts"]["Type"];

export type LinkedChoice = Schemas["LinkedChoice"]["Type"];

export type ManagedGuild = Schemas["ManagedGuild"]["Type"];

export type PublicConnection = Schemas["PublicConnection"]["Type"];

export type ReadableGuild = Schemas["ReadableGuild"]["Type"];

export type ReadyDashboard = Schemas["ReadyDashboard"]["Type"];

export type SettingsChannel = Schemas["SettingsChannel"]["Type"];
