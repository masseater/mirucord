import { isMemberJob } from "@repo/ingest-util-gateway-contract";
import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { discordMemberSchema } from "@repo/shared-util-discord";
import { Array, Option, pipe, Schema } from "effect";

import { latestBy, mergeGrouped } from "./guild-batch.ts";

type GatewayJob = Parameters<typeof isGuildJob>[0];
type MemberJob = Extract<GatewayJob, { readonly kind: "members" | "depart" }>;
type DiscordMember = ReturnType<typeof discordMemberSchema>["Type"];

/** @hime5 gateway.app.member-job.members-per-job */
const MEMBERS_PER_JOB = 100;

/** @hime5 gateway.app.member-job.member-event */
const MemberEvent = Schema.Struct({ ...discordMemberSchema().fields, guild_id: Schema.String });

/** @hime5 gateway.app.member-job.depart-event */
const DepartEvent = Schema.Struct({
  guild_id: Schema.String,
  user: Schema.Struct({ id: Schema.String }),
});

const decodeMember = Schema.decodeOption(MemberEvent);
const decodeDepart = Schema.decodeOption(DepartEvent);

export const membersJob = (data: typeof MemberEvent.Encoded): Option.Option<GatewayJob> =>
  decodeMember(data).pipe(
    Option.map(({ guild_id, ...member }) => ({
      kind: "members",
      guildId: guild_id,
      members: [member],
    })),
  );

export const departJob = (data: typeof DepartEvent.Encoded): Option.Option<GatewayJob> =>
  decodeDepart(data).pipe(
    Option.map(({ guild_id, user }) => ({ kind: "depart", guildId: guild_id, userIds: [user.id] })),
  );

export const memberJobKeyOf = (job: MemberJob): string => {
  if (job.kind === "members") {
    return `${job.guildId}-${Array.headNonEmpty(job.members).user.id}`;
  }
  return `${job.guildId}-${Array.headNonEmpty(job.userIds)}`;
};

/** @hime5 gateway.app.member-job.member-change */
type MemberChange = Readonly<{
  guildId: string;
  userId: string;
  member: Option.Option<DiscordMember>;
}>;

const memberChangesOf = (job: MemberJob): readonly MemberChange[] => {
  if (job.kind === "members") {
    return pipe(
      job.members,
      Array.map((member) => ({
        guildId: job.guildId,
        userId: member.user.id,
        member: Option.some(member),
      })),
    );
  }
  return pipe(
    job.userIds,
    Array.map((userId) => ({ guildId: job.guildId, userId, member: Option.none() })),
  );
};

const jobsOfGuild = (changes: Array.NonEmptyReadonlyArray<MemberChange>): readonly GatewayJob[] => {
  const { guildId } = Array.headNonEmpty(changes);
  const members = pipe(
    changes,
    Array.flatMap(({ member }) => Option.toArray(member)),
  );
  const departed = pipe(
    changes,
    Array.filter(({ member }) => Option.isNone(member)),
    Array.map(({ userId }) => userId),
  );
  return [
    ...pipe(
      Array.chunksOf(members, MEMBERS_PER_JOB),
      Array.map((chunk): GatewayJob => ({ kind: "members", guildId, members: chunk })),
    ),
    ...pipe(
      Array.chunksOf(departed, MEMBERS_PER_JOB),
      Array.map((chunk): GatewayJob => ({ kind: "depart", guildId, userIds: chunk })),
    ),
  ];
};

export const mergeMemberJobs = (jobs: readonly GatewayJob[]): readonly GatewayJob[] => {
  const changes = pipe(jobs, Array.filter(isMemberJob), Array.flatMap(memberChangesOf));
  return mergeGrouped({
    items: latestBy(changes, ({ guildId, userId }) => `${guildId}/${userId}`),
    groupKey: ({ guildId }) => guildId,
    build: jobsOfGuild,
  });
};
