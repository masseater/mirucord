import { asc, max } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { rowChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";

import { searchChannel } from "./search-channel.schema.ts";

/** @hime5 web.shared.guild-message.api.search-channels-server.first-position */
const FIRST_POSITION = 0;
/** @hime5 web.shared.guild-message.api.search-channels-server.position-step */
const POSITION_STEP = 1;

const knownChannels: InGuild<ReadonlyMap<string, number>> = guildQuery((db) =>
  db.select().from(searchChannel),
).pipe(
  Effect.map(
    (rows) =>
      new Map(
        pipe(
          rows,
          Array.map(({ id, position }) => [id, position]),
        ),
      ),
  ),
);

const nextPosition: InGuild<number> = guildQuery((db) =>
  db
    .select({ last: max(searchChannel.position) })
    .from(searchChannel)
    .get(),
).pipe(
  Effect.map((found) =>
    Option.fromUndefinedOr(found).pipe(
      Option.flatMap(({ last }) => Option.fromNullOr(last)),
      Option.match({ onNone: () => FIRST_POSITION, onSome: (last) => last + POSITION_STEP }),
    ),
  ),
);

const placed = (missing: readonly string[], start: number): InGuild<void> => {
  const rows = pipe(
    missing,
    Array.map((id, index) => ({ id, position: start + index })),
  );
  return Effect.forEach(
    rowChunks(rows),
    (chunk) => guildQuery((db) => db.insert(searchChannel).values([...chunk])),
    { concurrency: 1, discard: true },
  );
};

const addChannels = (missing: readonly string[]): InGuild<ReadonlyMap<string, number>> =>
  nextPosition.pipe(
    Effect.flatMap((start) => placed(missing, start)),
    Effect.andThen(knownChannels),
  );

const positionsOf = (channelIds: readonly string[]): InGuild<ReadonlyMap<string, number>> =>
  knownChannels.pipe(
    Effect.flatMap((known) => {
      const missing = Array.dedupe(
        pipe(
          channelIds,
          Array.filter((id) => !known.has(id)),
        ),
      );
      if (Array.isReadonlyArrayNonEmpty(missing)) {
        return addChannels(missing);
      }
      return Effect.succeed(known);
    }),
  );

const channelList: InGuild<readonly string[]> = guildQuery((db) =>
  db.select({ id: searchChannel.id }).from(searchChannel).orderBy(asc(searchChannel.position)),
).pipe(Effect.map(Array.map(({ id }) => id)));

/** @hime5 web.shared.guild-message.api.search-channels-server.search-channels */
export type SearchChannels = Readonly<{
  positions: (channelIds: readonly string[]) => InGuild<ReadonlyMap<string, number>>;
  list: InGuild<readonly string[]>;
}>;

export const searchChannels: SearchChannels = {
  positions: positionsOf,
  list: channelList,
};
