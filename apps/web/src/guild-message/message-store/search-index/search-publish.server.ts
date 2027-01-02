import { Array, Effect, Number, Option, pipe } from "effect";

import type { InGuild } from "#/guild-message/guild-database.server.ts";
import {
  deletePrefix,
  deleteSegments,
  writeFiles,
} from "#/guild-message/search-files/index.server.ts";
import {
  deletedEntry,
  writeSearchHead,
  EARLIEST,
  recentOf,
  sealedOf,
  segmentNames,
  searchLedger,
} from "#/guild-message/search-state/index.server.ts";
import type { Segment } from "#/guild-message/search-state/index.server.ts";

import { archiveStep } from "./search-archive.server.ts";
import type { ArchiveStatus } from "./search-archive.server.ts";
import { buildPiece, recordPieces } from "./search-build.server.ts";
import type { Publisher } from "./search-build.server.ts";
import { PURGE_AFTER_MS, searchPlanner } from "./search-plan.server.ts";
import type { PieceRow, PieceSpec, Plan } from "./search-plan.server.ts";
import { recentPlan } from "./search-recent.server.ts";
import { SEQUENTIAL } from "./sequential.ts";

/** @hime5 web.shared.guild-message.api.search-publish-server.replacement */
type Replacement = Readonly<{
  kind: Segment["kind"];
  replaced: readonly Segment[];
  pieces: readonly PieceSpec[];
}>;

const replaceSegments = (
  publisher: Publisher,
  { kind, replaced, pieces }: Replacement,
): InGuild<readonly Segment[]> =>
  searchLedger.latestVersion.pipe(
    Effect.flatMap((built) =>
      Effect.forEach(pieces, (piece) => buildPiece({ publisher, kind, piece }), {
        concurrency: SEQUENTIAL,
      }).pipe(
        Effect.tap((placed) =>
          writeFiles({
            bucket: publisher.bucket,
            files: pipe(
              placed,
              Array.flatMap(({ files }) => files),
            ),
          }),
        ),
        Effect.tap((placed) =>
          searchLedger
            .drop(replaced)
            .pipe(Effect.andThen(recordPieces({ publisher, kind, pieces: placed, built }))),
        ),
        Effect.as(replaced),
      ),
    ),
  );

const rebuildSealed = (publisher: Publisher, plan: Plan): InGuild<readonly Segment[]> => {
  if (plan.status === "recentOnly") {
    return Effect.succeed([]);
  }
  return replaceSegments(publisher, {
    kind: "sealed",
    replaced: plan.replaced,
    pieces: plan.pieces,
  });
};

/** @hime5 web.shared.guild-message.api.search-publish-server.recent-rebuild */
type RecentRebuild = Readonly<{ replaced: readonly Segment[]; rows: readonly PieceRow[] }>;

const replaceRecent = (
  publisher: Publisher,
  { replaced, rows }: RecentRebuild,
): InGuild<readonly Segment[]> => {
  if (Array.isReadonlyArrayEmpty(rows)) {
    return searchLedger.drop(replaced).pipe(Effect.as(replaced));
  }
  const pieces = [{ range: { from: EARLIEST, to: Option.none<number>() }, rows }];
  return replaceSegments(publisher, { kind: "recent", replaced, pieces });
};

const rebuildRecent = (publisher: Publisher, sealedChanged: boolean): InGuild<readonly Segment[]> =>
  Effect.all(
    {
      segments: searchLedger.segments,
      plan: recentPlan({ ...publisher, sealedChanged }),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap(({ segments, plan }) => {
      if (!plan.rebuild) {
        return Effect.succeed([]);
      }
      return searchPlanner
        .recentRows(sealedOf(segments))
        .pipe(
          Effect.flatMap((rows) =>
            replaceRecent(publisher, { replaced: Option.toArray(recentOf(segments)), rows }),
          ),
        );
    }),
  );

const earliestOf = (times: readonly number[]): Option.Option<number> =>
  Array.match(times, {
    onEmpty: () => Option.none(),
    onNonEmpty: (found) => Option.some(Array.min(found, Number.Order)),
  });

const purgeAt = (invalid: Option.Option<number>): readonly number[] =>
  Option.toArray(invalid.pipe(Option.map((since) => since + PURGE_AFTER_MS)));

const laterRun = (publisher: Publisher): InGuild<Option.Option<number>> =>
  searchLedger.segments.pipe(
    Effect.map((segments) => segmentNames(sealedOf(segments))),
    Effect.flatMap((sealed) =>
      Effect.all(
        {
          invalid: searchLedger.oldestInvalid(sealed),
          plan: recentPlan({ ...publisher, sealedChanged: false }),
        },
        { concurrency: 1 },
      ),
    ),
    Effect.map(({ invalid, plan }) =>
      earliestOf([...purgeAt(invalid), ...Option.toArray(plan.waitUntil)]),
    ),
  );

const nextRun = (publisher: Publisher, archive: ArchiveStatus): InGuild<Option.Option<number>> => {
  const { now } = publisher;
  if (archive !== "idle") {
    return Effect.succeedSome(now);
  }
  return searchPlanner.plan(now).pipe(
    Effect.flatMap((plan) => {
      if (plan.status === "rebuild") {
        return Effect.succeedSome(now);
      }
      return laterRun(publisher);
    }),
  );
};

/** @hime5 web.shared.guild-message.api.search-publish-server.rebuilt */
type Rebuilt = Readonly<{ replaced: readonly Segment[]; changed: boolean }>;

const rebuildAll = (publisher: Publisher): InGuild<Rebuilt> =>
  searchPlanner.plan(publisher.now).pipe(
    Effect.flatMap((plan) => {
      const sealedChanged = plan.status === "rebuild";
      return Effect.all(
        {
          recent: recentPlan({ ...publisher, sealedChanged }),
          segments: searchLedger.segments,
        },
        { concurrency: 1 },
      ).pipe(
        Effect.flatMap(({ recent, segments }) => {
          const recentChanged = recent.rebuild;
          const fresh = (sealedChanged || recentChanged) && Array.isReadonlyArrayEmpty(segments);
          return Effect.when(deletePrefix(publisher), Effect.succeed(fresh)).pipe(
            Effect.andThen(rebuildSealed(publisher, plan)),
            Effect.zipWith(
              Effect.suspend(() => rebuildRecent(publisher, sealedChanged)),
              (sealed, rebuilt) => ({
                replaced: [...sealed, ...rebuilt],
                changed: sealedChanged || recentChanged,
              }),
            ),
          );
        }),
      );
    }),
  );

export const publishSearch = (publisher: Publisher): InGuild<Option.Option<number>> => {
  const { bucket, guildId } = publisher;
  const archiving = searchPlanner
    .plan(publisher.now)
    .pipe(
      Effect.flatMap((plan) => archiveStep({ ...publisher, mayStart: plan.status !== "rebuild" })),
    );
  return Effect.all([rebuildAll(publisher), archiving], {
    concurrency: SEQUENTIAL,
  }).pipe(
    Effect.tap(([{ changed }, archive]) =>
      Effect.when(writeSearchHead(publisher), Effect.succeed(changed || archive === "finished")),
    ),
    Effect.tap(([{ replaced }]) =>
      deleteSegments({
        bucket,
        guildId,
        segments: pipe(
          replaced,
          Array.map((segment) => deletedEntry(segment)),
        ),
      }),
    ),
    Effect.flatMap(([, archive]) => nextRun(publisher, archive)),
    Effect.withSpan("search.publish", { attributes: { guildId } }),
  );
};
