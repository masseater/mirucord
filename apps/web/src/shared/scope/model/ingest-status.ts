import { Array, Option, pipe } from "effect";

import type { Backfill } from "#/shared/db";

/** @hime5 web.shared.scope.model.ingest-status.consent */
export const CONSENT = {
  consented: "consented",
  notConsented: "notConsented",
} as const;

export const CONSENTS = [CONSENT.consented, CONSENT.notConsented] as const;

export type Consent = (typeof CONSENTS)[number];

/** @hime5 web.shared.scope.model.ingest-status.ingest-status */
export const INGEST_STATUS = {
  notConsented: "notConsented",
  waiting: "waiting",
  backfilling: "backfilling",
  done: "done",
  empty: "empty",
} as const;

export const INGEST_STATUSES = [
  INGEST_STATUS.notConsented,
  INGEST_STATUS.waiting,
  INGEST_STATUS.backfilling,
  INGEST_STATUS.done,
  INGEST_STATUS.empty,
] as const;

export type IngestStatus = (typeof INGEST_STATUSES)[number];

/** @hime5 web.shared.scope.model.ingest-status.channel-progress */
export type ChannelProgress = Readonly<{
  newest: Option.Option<string>;
  backfill: Backfill;
}>;

export const READY: ReadonlySet<IngestStatus> = new Set([INGEST_STATUS.done, INGEST_STATUS.empty]);

/** @hime5 web.shared.scope.model.ingest-status.progress-status */
const PROGRESS_STATUS = {
  pending: { stored: INGEST_STATUS.backfilling, none: INGEST_STATUS.waiting },
  done: { stored: INGEST_STATUS.done, none: INGEST_STATUS.empty },
} as const;

const progressStatus = ({ newest, backfill }: ChannelProgress): IngestStatus =>
  Option.match(newest, {
    onNone: () => PROGRESS_STATUS[backfill].none,
    onSome: () => PROGRESS_STATUS[backfill].stored,
  });

/** @hime5 web.shared.scope.model.ingest-status.forum-rule */
type ForumRule = Readonly<{
  status: IngestStatus;
  matches: (statuses: readonly IngestStatus[]) => boolean;
}>;

const FORUM_RULES: readonly ForumRule[] = [
  {
    status: INGEST_STATUS.waiting,
    matches: (statuses) => !Array.isReadonlyArrayNonEmpty(statuses),
  },
  {
    status: INGEST_STATUS.empty,
    matches: (statuses) =>
      pipe(
        statuses,
        Array.every((status) => status === INGEST_STATUS.empty),
      ),
  },
  {
    status: INGEST_STATUS.done,
    matches: (statuses) =>
      pipe(
        statuses,
        Array.every((status) => READY.has(status)),
      ),
  },
  {
    status: INGEST_STATUS.waiting,
    matches: (statuses) =>
      pipe(
        statuses,
        Array.every((status) => status === INGEST_STATUS.waiting),
      ),
  },
];

const postsStatus = (posts: readonly ChannelProgress[]): IngestStatus => {
  const statuses = pipe(
    posts,
    Array.map((post) => progressStatus(post)),
  );
  return Array.findFirst(FORUM_RULES, ({ matches }) => matches(statuses)).pipe(
    Option.map(({ status }) => status),
    Option.getOrElse((): IngestStatus => INGEST_STATUS.backfilling),
  );
};

/** @hime5 web.shared.scope.model.ingest-status.status-request */
export type StatusRequest =
  | Readonly<{ consent: Consent; kind: "channel"; progress: ChannelProgress }>
  | Readonly<{ consent: Consent; kind: "forum"; posts: readonly ChannelProgress[] }>;

export const ingestStatus = (request: StatusRequest): IngestStatus => {
  if (request.consent === CONSENT.notConsented) {
    return INGEST_STATUS.notConsented;
  }
  if (request.kind === "forum") {
    return postsStatus(request.posts);
  }
  return progressStatus(request.progress);
};
