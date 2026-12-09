import { Array, Effect, Option, pipe } from "effect";

import { decodeVector } from "#/ai";
import { openBytes, sealBytes } from "#/crypto/index.server";

import type { Grouped } from "./clusters.ts";
import { vectorFileKey } from "./search-files.server.ts";
import type { StoredFile } from "./search-files.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { blockOf, encodeBlock } from "./vector-block.ts";
import type { VectorEntry } from "./vector-block.ts";
import { vectorContext } from "./vector-embed.server.ts";
import type { Keys } from "./vector-embed.server.ts";
import type { StoredVector } from "./vector-ledger.server.ts";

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
