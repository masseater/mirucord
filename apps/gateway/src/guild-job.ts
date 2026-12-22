import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import type { Discord } from "dfx";
import { Option, Schema } from "effect";

type GatewayJob = Parameters<typeof isGuildJob>[0];

/** @hime5 gateway.app.guild-job.guild-event */
const GuildEvent = Schema.Struct({ id: Schema.String });

/** @hime5 gateway.app.guild-job.guild-change-event */
const GuildChangeEvent = Schema.Struct({ guild_id: Schema.optionalKey(Schema.String) });

const decodeGuild = Schema.decodeOption(GuildEvent);
const decodeGuildChange = Schema.decodeOption(GuildChangeEvent);
export const joinJob = (data: typeof GuildEvent.Encoded): Option.Option<GatewayJob> =>
  decodeGuild(data).pipe(Option.map(({ id }) => ({ kind: "join", guildId: id })));

export const leaveJob = (
  data: Readonly<Discord.GatewayGuildDeleteDispatchData>,
): Option.Option<GatewayJob> =>
  Option.liftPredicate(data, ({ unavailable }) => unavailable !== true).pipe(
    Option.map(({ id }) => ({ kind: "leave", guildId: id })),
  );

export const resyncJob = (): Option.Option<GatewayJob> => Option.some({ kind: "resync" });

export const syncJobOf = (guildId: string): GatewayJob => ({ kind: "sync", guildId });

export const syncJob = (data: typeof GuildChangeEvent.Encoded): Option.Option<GatewayJob> =>
  decodeGuildChange(data).pipe(
    Option.flatMap(({ guild_id }) => Option.fromUndefinedOr(guild_id)),
    Option.map(syncJobOf),
  );

export const guildUpdateJob = (data: typeof GuildEvent.Encoded): Option.Option<GatewayJob> =>
  decodeGuild(data).pipe(Option.map(({ id }) => syncJobOf(id)));
