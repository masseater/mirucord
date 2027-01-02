import { Array, Effect, Option, pipe } from "effect";

import { decodeVector } from "#/ai";
import { openBytes } from "#/crypto/index.server";
import type { Segment, VectorEntry, Keys } from "#/guild-message/search-state/index.server.ts";

import { vectorContext } from "./vector-embed.server.ts";
import type { StoredVector } from "./vector-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.vector-files-server.no-bytes */
const NO_BYTES = 0;

/** @hime5 web.shared.guild-message.api.vector-files-server.sealed-vector */
type SealedVector = Readonly<{ ordinal: number; channelId: string; id: string; bytes: Uint8Array }>;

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
        Option.filter((bytes) => bytes.length > NO_BYTES),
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
