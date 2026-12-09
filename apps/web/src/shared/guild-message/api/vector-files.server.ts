import { Array, Effect, Option, pipe } from "effect";

import { decodeVector } from "#/shared/ai";
import { openBytes, sealBytes } from "#/shared/crypto/index.server";
import { vectorFileKey } from "#/shared/guild-message/api/search-files.server";
import type { StoredFile } from "#/shared/guild-message/api/search-files.server";
import type { Segment } from "#/shared/guild-message/api/search-ledger.server";
import { vectorContext } from "#/shared/guild-message/api/vector-embed.server";
import type { Keys } from "#/shared/guild-message/api/vector-embed.server";
import type { StoredVector } from "#/shared/guild-message/api/vector-ledger.server";
import type { Grouped } from "#/shared/guild-message/lib/clusters";
import { blockOf, encodeBlock } from "#/shared/guild-message/lib/vector-block";
import type { VectorEntry } from "#/shared/guild-message/lib/vector-block";

/** @hime5 web.shared.guild-message.api.vector-files-server.empty */
const EMPTY = 0;

/** @hime5 web.shared.guild-message.api.vector-files-server.sealed-vector */
type SealedVector = Readonly<{ ordinal: number; channelId: string; id: string; bytes: Uint8Array }>;

/** @hime5 web.shared.guild-message.api.vector-files-server.named-block */
type NamedBlock = Readonly<{ file: string; entries: readonly VectorEntry[] }>;

const sealedVectors = (
  segment: Segment,
  stored: readonly StoredVector[],
): readonly SealedVector[] => {
  const ordinals = new Map(
    pipe(
      segment.ids,
      Array.map((id, ordinal) => [id, ordinal]),
    ),
  );
  return pipe(
    stored,
    Array.flatMap(({ id, channelId, vector }) =>
      Option.fromNullOr(vector).pipe(
        Option.filter((bytes) => bytes.length > EMPTY),
        Option.flatMap((bytes) =>
          Option.map(Option.fromUndefinedOr(ordinals.get(id)), (ordinal) => ({
            ordinal,
            channelId,
            id,
            bytes,
          })),
        ),
        Option.toArray,
      ),
    ),
  );
};

export const openEntries = ({
  keys,
  segment,
  stored,
}: Readonly<{ keys: Keys; segment: Segment; stored: readonly StoredVector[] }>): Effect.Effect<
  readonly VectorEntry[]
> =>
  Effect.forEach(
    sealedVectors(segment, stored),
    ({ ordinal, channelId, id, bytes }) =>
      openBytes({
        bytes,
        key: keys.key,
        context: vectorContext({ guildId: keys.guildId, messageId: id }),
      }).pipe(
        Effect.map((opened) =>
          Option.map(decodeVector(opened), (vector): VectorEntry => ({
            ordinal,
            channelId,
            vector,
          })),
        ),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map(Array.getSomes));

const namedBlocks = (through: number, grouped: Grouped): readonly NamedBlock[] =>
  pipe(
    grouped.clusters,
    Array.map((entries, cluster) => ({ file: `v${through}-${cluster}`, entries })),
  );

export const sealFiles = ({
  keys,
  segment,
  through,
  grouped,
}: Readonly<{
  keys: Keys;
  segment: Segment;
  through: number;
  grouped: Grouped;
}>): Effect.Effect<readonly StoredFile[]> =>
  Effect.forEach(
    namedBlocks(through, grouped),
    ({ file, entries }) => {
      const key = vectorFileKey({ guildId: keys.guildId, segment: segment.name, file });
      return encodeBlock(blockOf(entries)).pipe(
        Effect.flatMap((bytes) => sealBytes({ bytes, key: keys.key, context: key })),
        Effect.map((sealed): StoredFile => ({ key, body: Uint8Array.from(sealed).buffer })),
      );
    },
    { concurrency: 1 },
  );
