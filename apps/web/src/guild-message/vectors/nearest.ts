import { Array, Order, pipe } from "effect";

import { DIMENSIONS } from "#/ai";
import type { Quantized } from "#/ai";
import type { VectorBlock } from "#/guild-message/search-state/index.server.ts";

/** @hime5 web.shared.guild-message.lib.nearest.scored */
export type Scored = Readonly<{ row: number; score: number }>;

/** @hime5 web.shared.guild-message.lib.nearest.score-request */
export type ScoreRequest = Readonly<{
  query: Quantized;
  block: VectorBlock;
  keep: (row: number) => boolean;
  limit: number;
}>;

/** @hime5 web.shared.guild-message.lib.nearest.no-score */
const NO_SCORE = 0;
/** @hime5 web.shared.guild-message.lib.nearest.index-step */
const INDEX_STEP = 1;

const byScore = Order.flip(Order.mapInput(Order.Number, ({ score }: Scored) => score));

const dotAt = (query: Int8Array, block: VectorBlock, row: number): number => {
  const offset = row * DIMENSIONS;
  let sum = NO_SCORE;
  for (let dimension = NO_SCORE; dimension < DIMENSIONS; dimension += INDEX_STEP) {
    sum += (query[dimension] ?? NO_SCORE) * (block.values[offset + dimension] ?? NO_SCORE);
  }
  return sum;
};

const scoreAt = ({ query, block }: ScoreRequest, row: number): number =>
  dotAt(query.values, block, row) * query.scale * (block.scales[row] ?? NO_SCORE);

export const nearestRows = (request: ScoreRequest): readonly Scored[] =>
  pipe(
    Array.range(NO_SCORE, request.block.ordinals.length - INDEX_STEP),
    Array.filter((row) => row < request.block.ordinals.length && request.keep(row)),
    Array.map((row) => ({ row, score: scoreAt(request, row) })),
    (rows) => Array.sort(rows, byScore),
    Array.take(request.limit),
  );
