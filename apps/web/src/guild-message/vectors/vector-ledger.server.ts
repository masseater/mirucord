import { and, count, eq, gt, inArray, isNotNull, isNull, max } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { BOUND_LIMIT, guildMessage } from "#/guild-message/guild-message.schema.ts";
import {
  inRange,
  rangeOf,
  searchLedger,
  searchSegment,
} from "#/guild-message/search-state/index.server.ts";
import type { Segment } from "#/guild-message/search-state/index.server.ts";

/** @hime5 web.shared.guild-message.api.vector-ledger-server.no-vector */
const NO_VECTOR = 0;
/** @hime5 web.shared.guild-message.api.vector-ledger-server.one-row */
const ONE_ROW = 1;

/** @hime5 web.shared.guild-message.api.vector-ledger-server.stored-vector */
export type StoredVector = Readonly<{ id: string; channelId: string; vector: Uint8Array | null }>;

/** @hime5 web.shared.guild-message.api.vector-ledger-server.coverage */
export type Coverage = Readonly<{ stored: number; embedded: number }>;

const hasRow = (condition: SQL): InGuild<boolean> =>
  guildQuery((db) =>
    db.select({ id: guildMessage.id }).from(guildMessage).where(condition).limit(ONE_ROW).get(),
  ).pipe(Effect.map((found) => Option.isSome(Option.fromUndefinedOr(found))));

const segmentConditions = (segment: Segment): readonly SQL[] => {
  if (segment.kind === "sealed") {
    const range = inRange(rangeOf(segment));
    return [and(range, isNotNull(guildMessage.tokens)) ?? range];
  }
  return pipe(
    Array.chunksOf(segment.ids, BOUND_LIMIT),
    Array.map((chunk) => inArray(guildMessage.id, [...chunk])),
  );
};

const anyWhere = (segment: Segment, extra: SQL): InGuild<boolean> =>
  Effect.findFirst(segmentConditions(segment), (condition) =>
    hasRow(and(condition, extra) ?? condition),
  ).pipe(Effect.map(Option.isSome));

const latestVectorAt: InGuild<number> = guildQuery((db) =>
  db
    .select({ at: max(guildMessage.vectorAt) })
    .from(guildMessage)
    .get(),
).pipe(
  Effect.map((found) =>
    Option.fromUndefinedOr(found).pipe(
      Option.flatMap(({ at }) => Option.fromNullOr(at)),
      Option.getOrElse(() => NO_VECTOR),
    ),
  ),
);

const isStale = (segment: Segment): InGuild<boolean> =>
  Option.match(Option.fromNullOr(segment.vectorThrough), {
    onNone: () => Effect.succeed(true),
    onSome: (through) => anyWhere(segment, gt(guildMessage.vectorAt, through)),
  });

const isReady = (segment: Segment): InGuild<boolean> => {
  if (segment.kind === "recent") {
    return Effect.succeed(true);
  }
  return anyWhere(segment, isNull(guildMessage.vector)).pipe(Effect.map((missing) => !missing));
};

const staleSegments: InGuild<readonly Segment[]> = searchLedger.segments.pipe(
  Effect.flatMap((segments) =>
    Effect.filter(
      segments,
      (segment) =>
        isStale(segment).pipe(
          Effect.flatMap((stale) => {
            if (!stale) {
              return Effect.succeed(false);
            }
            return isReady(segment);
          }),
        ),
      { concurrency: 1 },
    ),
  ),
);

const storedVectors = (ids: readonly string[]): InGuild<readonly StoredVector[]> =>
  inChunks(ids, (chunk) =>
    guildQuery((db) =>
      db
        .select({
          id: guildMessage.id,
          channelId: guildMessage.channelId,
          vector: guildMessage.vector,
        })
        .from(guildMessage)
        .where(inArray(guildMessage.id, [...chunk])),
    ),
  );

/** @hime5 web.shared.guild-message.api.vector-ledger-server.published */
export type Published = Readonly<{ segment: Segment; through: number; clusters: number }>;

const markPublished = ({ segment, through, clusters }: Published): InGuild<void> =>
  guildQuery((db) =>
    db
      .update(searchSegment)
      .set({ vectorThrough: through, vectorClusters: clusters })
      .where(eq(searchSegment.name, segment.name)),
  );

const coverageOf: InGuild<Coverage> = guildQuery((db) =>
  db
    .select({ stored: count(), embedded: count(guildMessage.vector) })
    .from(guildMessage)
    .get(),
).pipe(
  Effect.map((found) =>
    Option.getOrElse(Option.fromUndefinedOr(found), () => ({
      stored: NO_VECTOR,
      embedded: NO_VECTOR,
    })),
  ),
);

/** @hime5 web.shared.guild-message.api.vector-ledger-server.vector-ledger */
export type VectorLedger = Readonly<{
  coverage: InGuild<Coverage>;
  latestVectorAt: InGuild<number>;
  staleSegments: InGuild<readonly Segment[]>;
  storedVectors: (ids: readonly string[]) => InGuild<readonly StoredVector[]>;
  markPublished: (published: Published) => InGuild<void>;
}>;

export const vectorLedger: VectorLedger = {
  coverage: coverageOf,
  latestVectorAt,
  staleSegments,
  storedVectors,
  markPublished,
};
