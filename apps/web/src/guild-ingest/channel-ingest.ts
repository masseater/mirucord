import { Array, Boolean, Function, Option, pipe } from "effect";

import type { ChannelIngest, GuildIngest } from "#/contract";
import { BOT_ACCESS } from "#/db";
import { INGEST_STATUS } from "#/scope";

import type { BotAccess } from "./bot-access.ts";
import type { ConsentScope } from "./consent-scope.ts";

/** @hime5 web.shared.guild-ingest.channel-ingest.data-first-arity */
const DATA_FIRST_ARITY = 2;
const BACKFILL_INGEST = {
  pending: INGEST_STATUS.backfilling,
  done: INGEST_STATUS.done,
} as const;
const EMPTY_INGEST = {
  pending: INGEST_STATUS.waiting,
  done: INGEST_STATUS.done,
} as const;
/** @hime5 web.shared.guild-ingest.channel-ingest.hidden-ingest */
const HIDDEN_INGEST = {
  granted: { stored: "paused", empty: "cleared" },
  awaiting: { stored: "unreadable", empty: "unreadable" },
} as const;

/** @hime5 web.shared.guild-ingest.channel-ingest.ingest-row */
export type IngestRow = Readonly<{
  newest: string | null;
  backfill: keyof typeof BACKFILL_INGEST;
  botAccess: BotAccess["status"];
}>;

const ingestOfDataFirst = (scope: ConsentScope, row: IngestRow): ChannelIngest => {
  const holding = Option.fromNullOr(row.newest).pipe(
    Option.isSome,
    Boolean.match({
      onTrue: () => "stored" as const,
      onFalse: () => "empty" as const,
    }),
  );
  if (row.botAccess === BOT_ACCESS.hidden) {
    return HIDDEN_INGEST[scope.status][holding];
  }
  if (scope.status === "awaiting") {
    return scope.status;
  }
  if (holding === "empty") {
    return EMPTY_INGEST[row.backfill];
  }
  return BACKFILL_INGEST[row.backfill];
};

const newestOfPosts = (posts: readonly IngestRow[]): Option.Option<string> =>
  pipe(
    posts,
    Array.map(({ newest }) => Option.fromNullOr(newest)),
    Array.getSomes,
    Array.head,
  );

const forumRowOfDataFirst = (
  forum: Pick<IngestRow, "botAccess">,
  posts: readonly IngestRow[],
): IngestRow => ({
  newest: Option.getOrNull(newestOfPosts(posts)),
  backfill: Boolean.match(
    Array.isReadonlyArrayNonEmpty(posts) &&
      pipe(
        posts,
        Array.every(({ backfill }) => backfill === "done"),
      ),
    { onTrue: () => "done" as const, onFalse: () => "pending" as const },
  ),
  botAccess: forum.botAccess,
});

export const forumRowOf: {
  (posts: readonly IngestRow[]): (forum: Pick<IngestRow, "botAccess">) => IngestRow;
  (forum: Pick<IngestRow, "botAccess">, posts: readonly IngestRow[]): IngestRow;
} = Function.dual(DATA_FIRST_ARITY, forumRowOfDataFirst);

/** @hime5 web.shared.guild-ingest.channel-ingest.guild-consent */
export type GuildConsent = "awaiting" | "granted" | "withdrawing";

const INGESTING = ["waiting", "backfilling"] as const satisfies readonly GuildIngest[];
const IN_PROGRESS: ReadonlySet<ChannelIngest> = new Set(INGESTING);
const COUNTED: ReadonlySet<ChannelIngest> = new Set([...INGESTING, "done"]);

const grantedIngest = (channels: readonly ChannelIngest[]): GuildIngest => {
  const counted = pipe(
    channels,
    Array.filter((ingest) => COUNTED.has(ingest)),
  );
  if (
    !pipe(
      counted,
      Array.some((ingest) => IN_PROGRESS.has(ingest)),
    )
  ) {
    return INGEST_STATUS.done;
  }
  if (
    pipe(
      counted,
      Array.every((ingest) => ingest === "waiting"),
    )
  ) {
    return INGEST_STATUS.waiting;
  }
  return INGEST_STATUS.backfilling;
};

const guildIngestOfDataFirst = (
  consent: GuildConsent,
  channels: readonly ChannelIngest[],
): GuildIngest => {
  if (consent === "granted") {
    return grantedIngest(channels);
  }
  return consent;
};

export const guildIngestOf: {
  (channels: readonly ChannelIngest[]): (consent: GuildConsent) => GuildIngest;
  (consent: GuildConsent, channels: readonly ChannelIngest[]): GuildIngest;
} = Function.dual(DATA_FIRST_ARITY, guildIngestOfDataFirst);

export const SCOPE_OF_CONSENT = {
  awaiting: { status: "awaiting" },
  granted: { status: "granted" },
  withdrawing: { status: "awaiting" },
} as const satisfies Record<GuildConsent, ConsentScope>;

export const ingestOf: {
  (row: IngestRow): (scope: ConsentScope) => ChannelIngest;
  (scope: ConsentScope, row: IngestRow): ChannelIngest;
} = Function.dual(DATA_FIRST_ARITY, ingestOfDataFirst);
