import type { PhraseHash } from "#/shared/guild-message/lib/phrases.server";

/** @hime5 web.shared.guild-message.api.store-types.stored-row */
export type StoredRow = Readonly<{
  id: string;
  channelId: string;
  authorId: string;
  sealed: string;
  createdAt: number;
  editedAt: number | null;
  describedWith: string | null;
}>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-state */
export type PhraseState =
  | Readonly<{ status: "pending" }>
  | Readonly<{ status: "extracted"; hashes: readonly PhraseHash[] }>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-column */
export type PhraseColumn = "messageId" | "authorId" | "channelId";

/** @hime5 web.shared.guild-message.api.store-types.note-status */
export type NoteStatus = "pending" | "common" | "server";

/** @hime5 web.shared.guild-message.api.store-types.phrase-note */
export type PhraseNote = Readonly<{
  phrase: string;
  status: Exclude<NoteStatus, "pending">;
  sealed: string | null;
  examples: readonly string[];
}>;

/** @hime5 web.shared.guild-message.api.store-types.note-claim */
export type NoteClaim = Readonly<{ phrases: readonly string[]; now: number }>;

/** @hime5 web.shared.guild-message.api.store-types.indexed-message */
export type IndexedMessage = Readonly<{
  row: StoredRow;
  tokens: readonly number[];
  phrases: PhraseState;
}>;

/** @hime5 web.shared.guild-message.api.store-types.tracked-row */
export type TrackedRow = Readonly<{ id: string; createdAt: number; version: number }>;

/** @hime5 web.shared.guild-message.api.store-types.write-mode */
export type WriteMode = "overwrite" | "adopt";

/** @hime5 web.shared.guild-message.api.store-types.stored-state */
export type StoredState = Readonly<{
  id: string;
  editedAt: number | null;
  describedWith: string | null;
}>;

/** @hime5 web.shared.guild-message.api.store-types.sealed-message */
export type SealedMessage = Readonly<{
  id: string;
  channelId: string;
  sealed: string;
  createdAt: number;
  editedAt: number | null;
}>;

/** @hime5 web.shared.guild-message.api.store-types.channel-count */
export type ChannelCount = Readonly<{ channelId: string; messages: number }>;

/** @hime5 web.shared.guild-message.api.store-types.channel-oldest */
export type ChannelOldest = Readonly<{ channelId: string; oldest: number }>;

/** @hime5 web.shared.guild-message.api.store-types.authored-message */
export type AuthoredMessage = Readonly<{ id: string; authorId: string }>;

/** @hime5 web.shared.guild-message.api.store-types.author-page */
export type AuthorPage = Readonly<{
  authorId: string;
  channelIds: readonly string[];
  before: string | null;
  limit: number;
}>;

/** @hime5 web.shared.guild-message.api.store-types.created-range */
export type CreatedRange = Readonly<{ from: number | null; upTo: number | null }>;

/** @hime5 web.shared.guild-message.api.store-types.read-page */
export type ReadPage = Readonly<{ before: string | null; limit: number }>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-channel */
export type PhraseChannel = Readonly<{ channelId: string; uses: number }>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-candidate */
export type PhraseCandidate = Readonly<{
  phrase: string;
  common: string;
  uses: number;
  people: number;
  lastUsedAt: number;
  channels: readonly PhraseChannel[];
}>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-tally */
export type PhraseTally = Readonly<{
  written: number;
  generation: number;
  candidates: readonly PhraseCandidate[];
  presence: readonly string[];
}>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-stats-lookup */
export type PhraseStatsLookup =
  | Readonly<{ status: "fresh"; body: string }>
  | Readonly<{ status: "stale" }>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-request */
export type PhraseRequest = Readonly<{ guildId: string; visibility: string; now: number }>;

/** @hime5 web.shared.guild-message.api.store-types.saved-stats */
export type SavedStats = Readonly<{
  body: string;
  written: number;
  generation: number;
  computedAt: number;
}>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-example */
export type PhraseExample = Readonly<{ phrase: string; messageIds: readonly string[] }>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-context */
export type PhraseContext = Readonly<{ messageId: string; messages: readonly SealedMessage[] }>;

/** @hime5 web.shared.guild-message.api.store-types.note-sample */
export type NoteSample = Readonly<{
  before: readonly SealedMessage[];
  use: SealedMessage;
  after: readonly SealedMessage[];
}>;

/** @hime5 web.shared.guild-message.api.store-types.phrase-samples */
export type PhraseSamples = Readonly<{ phrase: string; samples: readonly NoteSample[] }>;

/** @hime5 web.shared.guild-message.api.store-types.sample-request */
export type SampleRequest = Readonly<{ phrases: readonly string[]; channelIds: readonly string[] }>;

/** @hime5 web.shared.guild-message.api.store-types.unphrased-message */
export type UnphrasedMessage = SealedMessage & Readonly<{ authorId: string }>;

/** @hime5 web.shared.guild-message.api.store-types.extracted-phrases */
export type ExtractedPhrases = Readonly<{
  message: UnphrasedMessage;
  hashes: readonly PhraseHash[];
}>;
