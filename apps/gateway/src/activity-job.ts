import type { isGuildJob } from "@repo/ingest-util-gateway-contract";

import { mergeReactionJobs, reactionJobOf } from "./reaction-job.ts";
import { mergeVoiceJobs, voiceJobOf } from "./voice-job.ts";

type GatewayJob = Parameters<typeof isGuildJob>[0];

/** @hime5 gateway.app.activity-job.activity-jobs */
export const ACTIVITY_JOBS = [voiceJobOf, reactionJobOf];

export const mergeActivityJobs = (jobs: readonly GatewayJob[]): readonly GatewayJob[] => [
  ...mergeVoiceJobs(jobs),
  ...mergeReactionJobs(jobs),
];
