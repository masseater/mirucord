import { and, desc, eq, isNull } from "drizzle-orm";
import { Array, Boolean, Effect, Order, pipe, String } from "effect";

import { encodeVector } from "#/ai";
import type { Quantized } from "#/ai";
import { embedTexts, nextBudgetDay } from "#/ai/index.server";
import { openMessage, sealBytes } from "#/crypto/index.server";

import { guildQuery } from "./guild-database.server.ts";
import type { GuildDatabase } from "./guild-database.server.ts";
import { guildMessage } from "./guild-message.schema.ts";
import { searchableTexts } from "./search-tokens.server.ts";
import { vectorLedger } from "./vector-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.vector-embed-server.embed-batch */
const EMBED_BATCH = 50;
/** @hime5 web.shared.guild-message.api.vector-embed-server.batches-per-run */
const BATCHES_PER_RUN = 4;
/** @hime5 web.shared.guild-message.api.vector-embed-server.run-size */
const RUN_SIZE = EMBED_BATCH * BATCHES_PER_RUN;
/** @hime5 web.shared.guild-message.api.vector-embed-server.next */
const NEXT = 1;
/** @hime5 web.shared.guild-message.api.vector-embed-server.text-separator */
const TEXT_SEPARATOR = "\n";

/** @hime5 web.shared.guild-message.api.vector-embed-server.keys */
export type Keys = Readonly<{ guildId: string; key: CryptoKey }>;

/** @hime5 web.shared.guild-message.api.vector-embed-server.embed-outcome */
export type EmbedOutcome =
  | Readonly<{ status: "done" }>
  | Readonly<{ status: "more" }>
  | Readonly<{ status: "waiting"; until: number }>;

/** @hime5 web.shared.guild-message.api.vector-embed-server.pending-row */
type PendingRow = Readonly<{
  id: string;
  channelId: string;
  sealed: string;
  version: number;
}>;

/** @hime5 web.shared.guild-message.api.vector-embed-server.embedding */
type Embedding = Readonly<{ row: PendingRow; text: string }>;

export const vectorContext = ({
  guildId,
  messageId,
}: Readonly<{ guildId: string; messageId: string }>): string => `${guildId}/${messageId}/vector`;

const pendingRows = (limit: number): Effect.Effect<readonly PendingRow[], never, GuildDatabase> =>
  guildQuery((db) =>
    db
      .select({
        id: guildMessage.id,
        channelId: guildMessage.channelId,
        sealed: guildMessage.sealed,
        version: guildMessage.version,
      })
      .from(guildMessage)
      .where(isNull(guildMessage.vector))
      .orderBy(desc(guildMessage.createdAt))
      .limit(limit),
  );

const storeVector = ({
  row,
  vector,
  at,
}: Readonly<{ row: PendingRow; vector: Uint8Array; at: number }>): Effect.Effect<
  void,
  never,
  GuildDatabase
> =>
  guildQuery((db) =>
    db
      .update(guildMessage)
      .set({ vector, vectorAt: at })
      .where(and(eq(guildMessage.id, row.id), eq(guildMessage.version, row.version))),
  );

const textsOf = (keys: Keys, rows: readonly PendingRow[]): Effect.Effect<readonly Embedding[]> =>
  Effect.forEach(
    rows,
    (row) =>
      openMessage(row.sealed, keys.key, {
        guildId: keys.guildId,
        channelId: row.channelId,
        messageId: row.id,
      }).pipe(
        Effect.map((body) => ({
          row,
          text: pipe(searchableTexts(body), Array.join(TEXT_SEPARATOR)),
        })),
      ),
    { concurrency: 1 },
  );

const sealVector = (keys: Keys, row: PendingRow, vector: Uint8Array): Effect.Effect<Uint8Array> =>
  sealBytes({
    bytes: vector,
    key: keys.key,
    context: vectorContext({ guildId: keys.guildId, messageId: row.id }),
  });

/** @hime5 web.shared.guild-message.api.vector-embed-server.batch */
export type Batch = Readonly<{ keys: Keys }>;

/** @hime5 web.shared.guild-message.api.vector-embed-server.embedded */
type Embedded = Readonly<{ row: PendingRow; vector: Quantized }>;

const storeVectors = Effect.fnUntraced(function* storeVectors(
  { keys }: Batch,
  { embedded, blank }: Readonly<{ embedded: readonly Embedded[]; blank: readonly Embedding[] }>,
) {
  const sealed = yield* Effect.forEach(
    embedded,
    ({ row, vector }) =>
      sealVector(keys, row, encodeVector(vector)).pipe(Effect.map((bytes) => ({ row, bytes }))),
    { concurrency: 1 },
  );
  const at = (yield* vectorLedger.latestVectorAt) + NEXT;
  yield* Effect.forEach(blank, ({ row }) => storeVector({ row, vector: new Uint8Array(), at }), {
    concurrency: 1,
    discard: true,
  });
  yield* Effect.forEach(sealed, ({ row, bytes }) => storeVector({ row, vector: bytes, at }), {
    concurrency: 1,
    discard: true,
  });
});

const embedChunk = Effect.fn("vectors.embedChunk")(function* embedChunk(
  batch: Batch,
  chunk: readonly Embedding[],
) {
  const result = yield* embedTexts({
    priority: "background",
    texts: pipe(
      chunk,
      Array.map(({ text }) => text),
    ),
  });
  if (result.status === "over-budget") {
    return false;
  }
  const embedded = Array.zipWith(chunk, result.vectors, ({ row }, vector) => ({ row, vector }));
  yield* storeVectors(batch, { embedded, blank: [] });
  yield* Effect.annotateCurrentSpan({ embedded: chunk.length });
  return true;
});

const byLength = Order.mapInput(Order.Number, ({ text }: Embedding) => text.length);

const wordedTexts = Effect.fnUntraced(function* wordedTexts(
  batch: Batch,
  rows: readonly PendingRow[],
) {
  const texts = yield* textsOf(batch.keys, rows);
  const blank = pipe(
    texts,
    Array.filter(({ text }) => String.isEmpty(text)),
  );
  yield* storeVectors(batch, { embedded: [], blank });
  return Array.sort(
    pipe(
      texts,
      Array.filter(({ text }) => String.isNonEmpty(text)),
    ),
    byLength,
  );
});

const runOutcome = (rows: number): EmbedOutcome =>
  Boolean.match(rows < RUN_SIZE, {
    onTrue: () => ({ status: "done" }),
    onFalse: () => ({ status: "more" }),
  });

export const embedPending = Effect.fn("vectors.embedPending")(function* embedPending(batch: Batch) {
  const rows = yield* pendingRows(RUN_SIZE);
  const worded = yield* wordedTexts(batch, rows);
  for (const chunk of Array.chunksOf(worded, EMBED_BATCH)) {
    if (!(yield* embedChunk(batch, chunk))) {
      return { status: "waiting", until: yield* nextBudgetDay } satisfies EmbedOutcome;
    }
  }
  return runOutcome(rows.length);
});
