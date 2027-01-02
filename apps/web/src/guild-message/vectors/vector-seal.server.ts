import { Array, Effect, pipe } from "effect";

import { sealBytes } from "#/crypto/index.server";
import { vectorFileKey } from "#/guild-message/search-files/index.server.ts";
import type { StoredFile } from "#/guild-message/search-files/index.server.ts";
import type { Segment, VectorEntry, Keys } from "#/guild-message/search-state/index.server.ts";
import { blockOf, encodeBlock } from "#/guild-message/search-state/index.server.ts";

import type { Grouped } from "./clusters.ts";

/** @hime5 web.shared.guild-message.api.vector-files-server.named-block */
type NamedBlock = Readonly<{ file: string; entries: readonly VectorEntry[] }>;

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
