import { isMemberJob, isVoiceJob } from "@repo/ingest-util-gateway-contract";
import type { isGuildWideJob } from "@repo/ingest-util-gateway-contract";

import { memberJobKeyOf } from "./member-job.ts";
import { reactionJobKeyOf } from "./reaction-job.ts";
import { voiceJobKeyOf } from "./voice-job.ts";

type GuildWideJob = Extract<
  Parameters<typeof isGuildWideJob>[0],
  { readonly kind: "members" | "depart" | "voice" | "voiceSnapshot" | "reactions" }
>;

export const guildWideKeyOf = (job: GuildWideJob): string => {
  if (isMemberJob(job)) {
    return memberJobKeyOf(job);
  }
  if (isVoiceJob(job)) {
    return voiceJobKeyOf(job);
  }
  return reactionJobKeyOf(job);
};
