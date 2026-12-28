import { CloudflareEnvironment } from "@alchemy.run/cloudflare";
import type { Workers } from "@alchemy.run/cloudflare";
import { Resource } from "alchemy";
import { succeed as succeedProvider } from "alchemy/Provider";
import { Effect } from "effect";

import { setWorkerIssues } from "./script-settings.ts";

/** @hime5 web.cloudflare.worker-issues.type */
const WORKER_ISSUES = "Mirucord.WorkerIssues";

type WorkerIssuesResource = Resource<
  typeof WORKER_ISSUES,
  Readonly<{ workerName: string; deployment: Workers.Worker["Attributes"]["hash"] }>,
  Readonly<{ accountId: string; workerName: string }>
>;

export const WorkerIssues = Resource<WorkerIssuesResource>(WORKER_ISSUES);

/**
 * @hime5 web.cloudflare.worker-issues.provider
 * @stability experimental
 */
export const workerIssuesProvider = succeedProvider(WorkerIssues, {
  diff: () => Effect.succeed({ action: "update" } as const),
  reconcile: ({ news }) =>
    setWorkerIssues(news.workerName, true).pipe(
      Effect.andThen(CloudflareEnvironment),
      Effect.flatten,
      Effect.map(({ accountId }) => ({ accountId, workerName: news.workerName })),
    ),
  delete: ({ output }) => setWorkerIssues(output.workerName, false),
});
