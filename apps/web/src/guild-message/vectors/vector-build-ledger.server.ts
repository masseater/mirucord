import { eq } from "drizzle-orm";
import { Effect, Option } from "effect";

import { openBytes, sealBytes } from "#/crypto/index.server";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { vectorBuild } from "#/guild-message/guild-message.schema.ts";
import type { Segment, VectorEntry, Keys } from "#/guild-message/search-state/index.server.ts";
import {
  blockOf,
  decodeBlock,
  encodeBlock,
  entriesOf,
} from "#/guild-message/search-state/index.server.ts";

/** @hime5 web.shared.guild-message.api.vector-build-ledger-server.build-row */
const BUILD_ROW = 1;

/** @hime5 web.shared.guild-message.api.vector-build-ledger-server.unassigned */
export const UNASSIGNED = 65_535;

/** @hime5 web.shared.guild-message.api.vector-build-ledger-server.vector-build-state */
export type VectorBuildState = Readonly<{
  through: number;
  centroids: readonly VectorEntry[];
  assigned: Uint16Array;
  next: number;
}>;

const contextOf = ({ guildId }: Keys, segment: Segment, part: string): string =>
  `${guildId}/${segment.name}/build-${part}`;

const asBytes = (assigned: Uint16Array): Uint8Array =>
  new Uint8Array(assigned.buffer, assigned.byteOffset, assigned.byteLength);

const assignedOf = (bytes: Uint8Array): Uint16Array =>
  new Uint16Array(Uint8Array.from(bytes).buffer);

type BuildRow = typeof vectorBuild.$inferSelect;

const openRow = (keys: Keys, segment: Segment, row: BuildRow): Effect.Effect<VectorBuildState> =>
  Effect.all(
    {
      centroids: openBytes({
        bytes: row.centroids,
        key: keys.key,
        context: contextOf(keys, segment, "centroids"),
      }).pipe(Effect.flatMap(decodeBlock), Effect.map(entriesOf)),
      assigned: openBytes({
        bytes: row.assigned,
        key: keys.key,
        context: contextOf(keys, segment, "assigned"),
      }).pipe(Effect.map(assignedOf)),
    },
    { concurrency: 1 },
  ).pipe(Effect.map((opened) => ({ ...opened, through: row.through, next: row.next })));

const sameSegment =
  (segment: Segment) =>
  (row: BuildRow): boolean =>
    row.segment === segment.name && row.builtAt === segment.builtAt;

export const readBuild = (keys: Keys, segment: Segment): InGuild<Option.Option<VectorBuildState>> =>
  guildQuery((db) => db.select().from(vectorBuild).where(eq(vectorBuild.id, BUILD_ROW)).get()).pipe(
    Effect.map((row) => Option.filter(Option.fromUndefinedOr(row), sameSegment(segment))),
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeedNone,
        onSome: (row) => openRow(keys, segment, row).pipe(Effect.asSome),
      }),
    ),
  );

export const saveBuild = (keys: Keys, segment: Segment, build: VectorBuildState): InGuild<void> =>
  Effect.all(
    {
      centroids: encodeBlock(blockOf(build.centroids)).pipe(
        Effect.flatMap((bytes) =>
          sealBytes({ bytes, key: keys.key, context: contextOf(keys, segment, "centroids") }),
        ),
      ),
      assigned: sealBytes({
        bytes: asBytes(build.assigned),
        key: keys.key,
        context: contextOf(keys, segment, "assigned"),
      }),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap((sealed) => {
      const row = {
        segment: segment.name,
        builtAt: segment.builtAt,
        through: build.through,
        next: build.next,
        ...sealed,
      };
      return guildQuery((db) =>
        db
          .insert(vectorBuild)
          .values({ id: BUILD_ROW, ...row })
          .onConflictDoUpdate({ target: vectorBuild.id, set: row }),
      );
    }),
  );

export const dropBuild: InGuild<void> = guildQuery((db) =>
  db.delete(vectorBuild).where(eq(vectorBuild.id, BUILD_ROW)),
);
