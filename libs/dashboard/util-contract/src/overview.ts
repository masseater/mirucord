import { Schema } from "effect";

import { GuildIngestSchema } from "./guild.ts";
import { SignedOutSchema } from "./signed-out.ts";

/** @hime5 dashboard-contract.overview.managed-guild */
export const ManagedGuildSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  iconUrl: Schema.NullOr(Schema.String),
  ingest: GuildIngestSchema,
});

/** @hime5 dashboard-contract.overview.readable-guild */
export const ReadableGuildSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  iconUrl: Schema.NullOr(Schema.String),
});

/** @hime5 dashboard-contract.overview.guild-listing */
export const GuildListingSchema = Schema.Union([
  Schema.Struct({ status: Schema.Literal("ready"), guilds: Schema.Array(ReadableGuildSchema) }),
  Schema.Struct({ status: Schema.Literal("unavailable") }),
]);

/** @hime5 dashboard-contract.overview.connected-app */
export const ConnectedAppSchema = Schema.Struct({
  clientId: Schema.String,
  name: Schema.String,
  connectedAt: Schema.NullOr(Schema.Finite),
  updatedAt: Schema.NullOr(Schema.Finite),
});

/** @hime5 dashboard-contract.overview.ready-dashboard */
export const ReadyDashboardSchema = Schema.Struct({
  status: Schema.Literal("ready"),
  name: Schema.String,
  guilds: Schema.Array(ManagedGuildSchema),
  inviteUrl: Schema.String,
  readable: GuildListingSchema,
  apps: Schema.Array(ConnectedAppSchema),
});

/** @hime5 dashboard-contract.overview.dashboard */
export const DashboardSchema = Schema.Union([SignedOutSchema, ReadyDashboardSchema]);

/** @hime5 dashboard-contract.overview.disconnect-result */
export const DisconnectResultSchema = Schema.Struct({
  status: Schema.Literals(["disconnected", "signedOut"]),
});
