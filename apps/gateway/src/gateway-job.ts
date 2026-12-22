import { isGuildJob, isGuildWideJob } from "@repo/ingest-util-gateway-contract";
import { discordMessageSchema } from "@repo/shared-util-discord";
import { Discord } from "dfx";
import type { GatewayMessageDeleteDispatchData } from "discord-api-types/v10";
import { Array, Match, Option, pipe, Schema } from "effect";

import { ACTIVITY_JOBS, mergeActivityJobs } from "./activity-job.ts";
import { latestBy, mergeGrouped } from "./guild-batch.ts";
import { guildUpdateJob, joinJob, leaveJob, resyncJob, syncJob, syncJobOf } from "./guild-job.ts";
import { guildWideKeyOf } from "./guild-wide-key.ts";
import { departJob, membersJob, mergeMemberJobs } from "./member-job.ts";

type GatewayJob = Parameters<typeof isGuildJob>[0];
type DiscordMessage = ReturnType<typeof discordMessageSchema>["Type"];

/** @hime5 gateway.app.gateway-job.gateway-payload */
export type GatewayPayload = Readonly<{ op: Discord.GatewayOpcodes }>;

/** @hime5 gateway.app.gateway-job.change */
type Change =
  | Readonly<{ kind: "refresh" }>
  | Readonly<{ kind: "forget" }>
  | Readonly<{ kind: "store"; message: DiscordMessage }>;

/** @hime5 gateway.app.gateway-job.messages-per-job */
const MESSAGES_PER_JOB = 100;

const MessageEvent = Schema.Struct({
  id: Schema.String,
  channel_id: Schema.String,
  guild_id: Schema.optionalKey(Schema.String),
}) satisfies Schema.Decoder<GatewayMessageDeleteDispatchData>;

/** @hime5 gateway.app.gateway-job.bulk-delete-event */
const BulkDeleteEvent = Schema.Struct({
  ids: Schema.Array(Schema.String),
  channel_id: Schema.String,
  guild_id: Schema.optionalKey(Schema.String),
});

const decodeMessage = Schema.decodeOption(MessageEvent);
const decodeFullMessage = Schema.decodeOption(discordMessageSchema());
const decodeBulkDelete = Schema.decodeOption(BulkDeleteEvent);

const isDispatch = (payload: GatewayPayload): payload is Discord.GatewayDispatchPayload =>
  payload.op === Discord.GatewayOpcodes.Dispatch;

/** @hime5 gateway.app.gateway-job.place */
type Place = Readonly<{ guildId: string; channelId: string }>;

type PlaceSource = Readonly<
  Pick<Discord.GatewayMessageCreateDispatchData, "channel_id" | "guild_id">
>;

const placeOf = ({ channel_id, guild_id }: PlaceSource): Option.Option<Place> =>
  Option.fromUndefinedOr(guild_id).pipe(
    Option.map((guildId) => ({ guildId, channelId: channel_id })),
  );

const storeOrRefreshJob = (
  data: typeof MessageEvent.Encoded & ReturnType<typeof discordMessageSchema>["Encoded"],
): Option.Option<GatewayJob> =>
  decodeMessage(data).pipe(
    Option.flatMap((event) =>
      placeOf(event).pipe(
        Option.map((place): GatewayJob =>
          Option.match(decodeFullMessage(data), {
            onNone: () => ({ kind: "refresh", ...place, messageIds: [event.id] }),
            onSome: (message) => ({ kind: "store", ...place, messages: [message] }),
          }),
        ),
      ),
    ),
  );

const forgetOf = (
  event: PlaceSource,
  messageIds: readonly [string, ...string[]],
): Option.Option<GatewayJob> =>
  placeOf(event).pipe(
    Option.map((place): GatewayJob => ({ kind: "forget", ...place, messageIds })),
  );

const forgetJob = (data: typeof MessageEvent.Encoded): Option.Option<GatewayJob> =>
  decodeMessage(data).pipe(Option.flatMap((event) => forgetOf(event, [event.id])));

const bulkJob = (data: typeof BulkDeleteEvent.Encoded): Option.Option<GatewayJob> =>
  decodeBulkDelete(data).pipe(
    Option.flatMap(({ ids, ...event }) =>
      Option.liftPredicate(ids, Array.isReadonlyArrayNonEmpty).pipe(
        Option.flatMap((messageIds) => forgetOf(event, messageIds)),
      ),
    ),
  );

const jobOfDispatch = Match.type<Discord.GatewayDispatchPayload>().pipe(
  Match.discriminator("t")(
    Discord.GatewayDispatchEvents.MessageCreate,
    Discord.GatewayDispatchEvents.MessageUpdate,
    (dispatch) => storeOrRefreshJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.MessageDelete, (dispatch) =>
    forgetJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.MessageDeleteBulk, (dispatch) =>
    bulkJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.GuildCreate, (dispatch) =>
    joinJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.GuildUpdate, (dispatch) =>
    guildUpdateJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.GuildDelete, (dispatch) =>
    leaveJob(dispatch.d),
  ),
  Match.discriminator("t")(
    Discord.GatewayDispatchEvents.GuildMemberAdd,
    Discord.GatewayDispatchEvents.GuildMemberUpdate,
    (dispatch) => membersJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.GuildMemberRemove, (dispatch) =>
    departJob(dispatch.d),
  ),
  Match.discriminator("t")(Discord.GatewayDispatchEvents.Ready, resyncJob),
  Match.discriminator("t")(
    Discord.GatewayDispatchEvents.ChannelCreate,
    Discord.GatewayDispatchEvents.ChannelUpdate,
    Discord.GatewayDispatchEvents.ChannelDelete,
    Discord.GatewayDispatchEvents.ThreadCreate,
    Discord.GatewayDispatchEvents.ThreadUpdate,
    Discord.GatewayDispatchEvents.ThreadDelete,
    Discord.GatewayDispatchEvents.GuildRoleCreate,
    Discord.GatewayDispatchEvents.GuildRoleUpdate,
    Discord.GatewayDispatchEvents.GuildRoleDelete,
    (dispatch) => syncJob(dispatch.d),
  ),
  Match.orElse((): Option.Option<GatewayJob> => Option.none()),
);

/** @hime5 gateway.app.gateway-job.received */
export type Received = Readonly<{ payload: GatewayPayload; now: number }>;

export const toGatewayJobs = ({ payload, now }: Received): readonly GatewayJob[] =>
  Option.match(Option.liftPredicate(payload, isDispatch), {
    onNone: () => [],
    onSome: (dispatch) => [
      ...Option.toArray(jobOfDispatch(dispatch)),
      ...pipe(
        ACTIVITY_JOBS,
        Array.flatMap((jobOf) => Option.toArray(jobOf(dispatch)(now))),
      ),
    ],
  });

/** @hime5 gateway.app.gateway-job.membership */
type Membership = "join" | "leave";

export const jobKeyOf = (job: GatewayJob): string => {
  if (job.kind === "resync") {
    return job.kind;
  }
  if (isGuildJob(job)) {
    return job.guildId;
  }
  if (job.kind === "store") {
    return Array.headNonEmpty(job.messages).id;
  }
  if (isGuildWideJob(job)) {
    return guildWideKeyOf(job);
  }
  return Array.headNonEmpty(job.messageIds);
};

/** @hime5 gateway.app.gateway-job.message-change */
type MessageChange = Place & Readonly<{ messageId: string; change: Change }>;

const messageChangesOf = (job: GatewayJob): readonly MessageChange[] => {
  if (job.kind === "resync" || isGuildJob(job) || isGuildWideJob(job)) {
    return [];
  }
  const place = { guildId: job.guildId, channelId: job.channelId };
  if (job.kind === "store") {
    return pipe(
      job.messages,
      Array.map((message) => ({
        ...place,
        messageId: message.id,
        change: { kind: "store", message },
      })),
    );
  }
  const change: Change = { kind: job.kind };
  return pipe(
    job.messageIds,
    Array.map((messageId) => ({ ...place, messageId, change })),
  );
};

const syncedGuildsOf = (job: GatewayJob): readonly string[] => {
  if (job.kind === "sync") {
    return [job.guildId];
  }
  return [];
};

const membershipOf = (job: GatewayJob): readonly (readonly [string, Membership])[] => {
  if (job.kind === "join" || job.kind === "leave") {
    return [[job.guildId, job.kind]];
  }
  return [];
};

const storedMessagesOf = (events: readonly MessageChange[]): readonly DiscordMessage[] =>
  pipe(
    events,
    Array.flatMap(({ change }) => {
      if (change.kind === "store") {
        return [change.message];
      }
      return [];
    }),
  );

const jobsOfGroup = (events: Array.NonEmptyReadonlyArray<MessageChange>): readonly GatewayJob[] => {
  const { change, guildId, channelId } = Array.headNonEmpty(events);
  if (change.kind === "store") {
    return pipe(
      Array.chunksOf(storedMessagesOf(events), MESSAGES_PER_JOB),
      Array.flatMap((chunk) =>
        Array.match(chunk, {
          onEmpty: (): readonly GatewayJob[] => [],
          onNonEmpty: (messages): readonly GatewayJob[] => [
            { kind: "store", guildId, channelId, messages },
          ],
        }),
      ),
    );
  }
  const messageIds = pipe(
    events,
    Array.map(({ messageId }) => messageId),
  );
  return pipe(
    Array.chunksOf(messageIds, MESSAGES_PER_JOB),
    Array.map((chunk): GatewayJob => ({
      kind: change.kind,
      guildId,
      channelId,
      messageIds: chunk,
    })),
  );
};

export const mergeJobs = (jobs: readonly GatewayJob[]): readonly GatewayJob[] => {
  const membership = new Map(
    pipe(
      jobs,
      Array.flatMap((job) => membershipOf(job)),
    ),
  );
  const moves = pipe(
    [...membership],
    Array.map(([guildId, kind]): GatewayJob => ({ kind, guildId })),
  );
  const syncs = pipe(
    jobs,
    Array.flatMap((job) => syncedGuildsOf(job)),
    Array.dedupe,
    Array.filter((guildId) => !membership.has(guildId)),
    Array.map((guildId) => syncJobOf(guildId)),
  );
  const changes = pipe(
    jobs,
    Array.flatMap((job) => messageChangesOf(job)),
  );
  return [
    ...Option.toArray(Array.findFirst(jobs, ({ kind }) => kind === "resync")),
    ...moves,
    ...syncs,
    ...mergeMemberJobs(jobs),
    ...mergeActivityJobs(jobs),
    ...mergeGrouped({
      items: latestBy(changes, ({ messageId }) => messageId),
      groupKey: ({ change, channelId }) => `${change.kind}:${channelId}`,
      build: jobsOfGroup,
    }),
  ];
};
