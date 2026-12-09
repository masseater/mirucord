import { Array, Effect, Option, pipe } from "effect";

import { archiveStep } from "#/shared/guild-message/api/search-archive.server";
import type { ArchiveStatus } from "#/shared/guild-message/api/search-archive.server";
import { buildPiece, recordPieces } from "#/shared/guild-message/api/search-build.server";
import type { Publisher } from "#/shared/guild-message/api/search-build.server";
import {
  deletePrefix,
  deleteSegments,
  writeFiles,
} from "#/shared/guild-message/api/search-files.server";
import { deletedEntry, writeSearchHead } from "#/shared/guild-message/api/search-head.server";
import {
  EARLIEST,
  recentOf,
  sealedOf,
  segmentNames,
  searchLedger,
} from "#/shared/guild-message/api/search-ledger.server";
import type { Segment } from "#/shared/guild-message/api/search-ledger.server";
import { PURGE_AFTER_MS, searchPlanner } from "#/shared/guild-message/api/search-plan.server";
import type { PieceRow, PieceSpec, Plan } from "#/shared/guild-message/api/search-plan.server";
import { recentPlan } from "#/shared/guild-message/api/search-recent.server";
import { SEQUENTIAL } from "#/shared/guild-message/lib/search-layout";

/** @hime5 web.shared.guild-message.api.search-publish-server.replacement */
type Replacement = Readonly<{
  kind: Segment["kind"];
  replaced: readonly Segment[];
  pieces: readonly PieceSpec[];
}>;

const replaceSegments = (
  publisher: Publisher,
  { kind, replaced, pieces }: Replacement,
): Effect.Effect<readonly Segment[]> => {
  const built = searchLedger(publisher.db).latestVersion();
  return Effect.forEach(pieces, (piece) => buildPiece({ publisher, kind, piece }), {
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
    Effect.map((placed) => {
      searchLedger(publisher.db).drop(replaced);
      recordPieces({ publisher, kind, pieces: placed, built });
      return replaced;
    }),
  );
};

const rebuildSealed = (publisher: Publisher, plan: Plan): Effect.Effect<readonly Segment[]> => {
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
): Effect.Effect<readonly Segment[]> => {
  if (Array.isReadonlyArrayEmpty(rows)) {
    searchLedger(publisher.db).drop(replaced);
    return Effect.succeed(replaced);
  }
  const pieces = [{ range: { from: EARLIEST, to: Option.none<number>() }, rows }];
  return replaceSegments(publisher, { kind: "recent", replaced, pieces });
};

const rebuildRecent = (
  publisher: Publisher,
  sealedChanged: boolean,
): Effect.Effect<readonly Segment[]> => {
  const segments = searchLedger(publisher.db).segments();
  const recent = recentOf(segments);
  if (!recentPlan({ ...publisher, sealedChanged }).rebuild) {
    return Effect.succeed([]);
  }
  return replaceRecent(publisher, {
    replaced: Option.toArray(recent),
    rows: searchPlanner(publisher.db).recentRows(sealedOf(segments)),
  });
};

const laterRun = (publisher: Publisher): Option.Option<number> => {
  const sealed = segmentNames(sealedOf(searchLedger(publisher.db).segments()));
  const purge = Option.map(
    searchLedger(publisher.db).oldestInvalid(sealed),
    (since) => since + PURGE_AFTER_MS,
  );
  return Array.match(
    [
      ...Option.toArray(purge),
      ...Option.toArray(recentPlan({ ...publisher, sealedChanged: false }).waitUntil),
    ],
    {
      onEmpty: () => Option.none(),
      onNonEmpty: (times) => Option.some(Math.min(...times)),
    },
  );
};

const nextRun = (publisher: Publisher, archive: ArchiveStatus): Option.Option<number> => {
  const { db, now } = publisher;
  if (archive !== "idle" || searchPlanner(db).plan(now).status === "rebuild") {
    return Option.some(now);
  }
  return laterRun(publisher);
};

/** @hime5 web.shared.guild-message.api.search-publish-server.rebuilt */
type Rebuilt = Readonly<{ replaced: readonly Segment[]; changed: boolean }>;

const rebuildAll = (publisher: Publisher): Effect.Effect<Rebuilt> => {
  const plan = searchPlanner(publisher.db).plan(publisher.now);
  const sealedChanged = plan.status === "rebuild";
  const recentChanged = recentPlan({ ...publisher, sealedChanged }).rebuild;
  const fresh =
    (sealedChanged || recentChanged) &&
    Array.isReadonlyArrayEmpty(searchLedger(publisher.db).segments());
  return Effect.when(deletePrefix(publisher), Effect.succeed(fresh)).pipe(
    Effect.andThen(rebuildSealed(publisher, plan)),
    Effect.zipWith(
      Effect.suspend(() => rebuildRecent(publisher, sealedChanged)),
      (sealed, recent) => ({
        replaced: [...sealed, ...recent],
        changed: sealedChanged || recentChanged,
      }),
    ),
  );
};

export const publishSearch = (publisher: Publisher): Effect.Effect<Option.Option<number>> => {
  const { bucket, guildId } = publisher;
  const archiving = Effect.suspend(() =>
    archiveStep({
      ...publisher,
      mayStart: searchPlanner(publisher.db).plan(publisher.now).status !== "rebuild",
    }),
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
    Effect.map(([, archive]) => nextRun(publisher, archive)),
    Effect.withSpan("search.publish", { attributes: { guildId } }),
  );
};
