import type { ForgetJob, RefreshJob, StoreJob } from "@repo/ingest-util-gateway-contract";
import { Array, Effect, Option, pipe } from "effect";

import { loadChannelKey } from "#/features/ingest-messages/api/ingest-channel.server";
import { oldestId, storeConsented } from "#/features/ingest-messages/api/message-page.server";
import type { IngestError } from "#/features/ingest-messages/api/message-page.server";
import { openGuildKeys } from "#/shared/crypto/index.server";
import { FORBIDDEN, NOT_FOUND, findMessage, listMessages } from "#/shared/discord/index.server";
import type { DiscordMessage } from "#/shared/discord/index.server";
import { deleteMessages, storedInChannel } from "#/shared/guild-ingest/message-rows.server";
import type { ChannelRef } from "#/shared/guild-ingest/message-rows.server";

/** @hime5 web.features.ingest-messages.api.gateway-jobs-server.snowflake-step */
const SNOWFLAKE_STEP = 1n;
/** @hime5 web.features.ingest-messages.api.gateway-jobs-server.listed-lookup-min */
const LISTED_LOOKUP_MIN = 2;

/** @hime5 web.features.ingest-messages.api.gateway-jobs-server.lookup */
type Lookup = Readonly<{ id: string; found: Option.Option<DiscordMessage> }>;

const forgetIn = (ref: ChannelRef, ids: readonly string[]): Effect.Effect<void> =>
  storedInChannel({ ...ref, ids }).pipe(
    Effect.flatMap((stored) => deleteMessages({ guildId: ref.guildId, ids: stored })),
  );

export const forgetMessages = (job: ForgetJob): Effect.Effect<void> =>
  forgetIn(job, job.messageIds);

const lookUpEach = (
  channelId: string,
  ids: readonly string[],
): Effect.Effect<readonly Lookup[], IngestError> =>
  Effect.forEach(
    ids,
    (id) => findMessage(channelId, id).pipe(Effect.map((found) => ({ id, found }))),
    { concurrency: 1 },
  );

const pageFrom = (
  channelId: string,
  oldest: string,
): Effect.Effect<readonly DiscordMessage[], IngestError> =>
  listMessages(channelId, {
    direction: "after",
    cursor: String(BigInt(oldest) - SNOWFLAKE_STEP),
  }).pipe(
    Effect.catchIf(
      (failure) => Option.contains(failure.status, NOT_FOUND),
      () => Effect.succeed([]),
    ),
  );

const listedPage = (job: RefreshJob): Effect.Effect<readonly DiscordMessage[], IngestError> =>
  Option.match(
    oldestId(job.messageIds).pipe(Option.filter(() => job.messageIds.length >= LISTED_LOOKUP_MIN)),
    {
      onNone: () => Effect.succeed([]),
      onSome: (oldest) => pageFrom(job.channelId, oldest),
    },
  );

const lookUp = (job: RefreshJob): Effect.Effect<readonly Lookup[], IngestError> =>
  listedPage(job).pipe(
    Effect.flatMap((page) => {
      const listed = new Set(
        pipe(
          page,
          Array.map(({ id }) => id),
        ),
      );
      const wanted = new Set(job.messageIds);
      const missing = pipe(
        job.messageIds,
        Array.filter((id) => !listed.has(id)),
      );
      return lookUpEach(job.channelId, missing).pipe(
        Effect.map((fetched) => [
          ...pipe(
            page,
            Array.filter(({ id }) => wanted.has(id)),
            Array.map((found) => ({ id: found.id, found: Option.some(found) })),
          ),
          ...fetched,
        ]),
      );
    }),
  );

const refreshWith = (job: RefreshJob, wrappedKey: string): Effect.Effect<void, IngestError> =>
  Effect.gen(function* refresh() {
    const keys = yield* openGuildKeys(wrappedKey);
    const lookups = yield* lookUp(job);
    const page = pipe(
      lookups,
      Array.flatMap(({ found }) => Option.toArray(found)),
    );
    const gone = pipe(
      lookups,
      Array.filter(({ found }) => Option.isNone(found)),
      Array.map(({ id }) => id),
    );
    yield* storeConsented({
      ...keys,
      job: { guildId: job.guildId, channelId: job.channelId },
      page,
    });
    yield* forgetIn(job, gone);
  });

const withChannelKey = <Failure>(
  job: Readonly<{ guildId: string; channelId: string }>,
  use: (wrappedKey: string) => Effect.Effect<void, Failure>,
): Effect.Effect<void, Failure> =>
  loadChannelKey(job).pipe(
    Effect.flatMap(Option.match({ onNone: () => Effect.void, onSome: use })),
  );

export const refreshMessages = (job: RefreshJob): Effect.Effect<void, IngestError> =>
  withChannelKey(job, (wrappedKey) => refreshWith(job, wrappedKey)).pipe(
    Effect.catchTag("DiscordRequestError", (failure) => {
      if (Option.contains(failure.status, FORBIDDEN)) {
        return Effect.void;
      }
      return Effect.fail(failure);
    }),
  );

export const storeGatewayMessages = (job: StoreJob): Effect.Effect<void> =>
  withChannelKey(job, (wrappedKey) =>
    openGuildKeys(wrappedKey).pipe(
      Effect.flatMap((keys) =>
        storeConsented({
          ...keys,
          job: { guildId: job.guildId, channelId: job.channelId },
          page: job.messages,
        }),
      ),
    ),
  );
