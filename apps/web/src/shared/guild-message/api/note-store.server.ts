import { and, asc, desc, eq, gt, gte, inArray, lt, ne, or } from "drizzle-orm";
import { Array, Duration, Option, pipe, String as Str } from "effect";

import type { MessageSide } from "#/shared/discord/index.server";
import { deleteIn, inChunks } from "#/shared/guild-message/api/bound-chunks.server";
import { PhraseStore } from "#/shared/guild-message/api/phrase-store.server";
import type { PhraseUse } from "#/shared/guild-message/api/phrase-use-ledger.server";
import type {
  NoteClaim,
  NoteSample,
  NoteStatus,
  PhraseColumn,
  PhraseNote,
  PhraseSamples,
  SampleRequest,
  SealedMessage,
} from "#/shared/guild-message/api/store-types";
import { guildMessage, SEALED_COLUMNS } from "#/shared/guild-message/model/guild-message.schema";
import { phraseNote } from "#/shared/guild-message/model/phrase-note.schema";

/** @hime5 web.shared.guild-message.api.note-store-server.example-separator */
const EXAMPLE_SEPARATOR = ",";
/** @hime5 web.shared.guild-message.api.note-store-server.never */
const NEVER = 0;
/** @hime5 web.shared.guild-message.api.note-store-server.claim-minutes */
const CLAIM_MINUTES = 3;
/** @hime5 web.shared.guild-message.api.note-store-server.claim-ms */
const CLAIM_MS = Duration.toMillis(Duration.minutes(CLAIM_MINUTES));
/** @hime5 web.shared.guild-message.api.note-store-server.first */
const FIRST = 0;
/** @hime5 web.shared.guild-message.api.note-store-server.samples-per-phrase */
const SAMPLES_PER_PHRASE = 6;
/** @hime5 web.shared.guild-message.api.note-store-server.sample-scan */
const SAMPLE_SCAN = 60;
/** @hime5 web.shared.guild-message.api.note-store-server.around */
const AROUND = 2;
const SETTLED_NOTES = ["common", "server"] as const satisfies readonly NoteStatus[];

const spreadOf = (uses: readonly PhraseUse[]): readonly PhraseUse[] => {
  const distinct = Array.dedupeWith(uses, (left, right) => left.authorId === right.authorId);
  const picked = new Set(
    pipe(
      distinct,
      Array.map(({ messageId }) => messageId),
    ),
  );
  return [
    ...distinct,
    ...pipe(
      uses,
      Array.filter(({ messageId }) => !picked.has(messageId)),
    ),
  ].slice(FIRST, SAMPLES_PER_PHRASE);
};

const examplesOf = (examples: string): readonly string[] =>
  pipe(
    examples,
    Str.split(EXAMPLE_SEPARATOR),
    Array.filter((id) => id.length > NEVER),
  );

const settledOf = (status: NoteStatus): Option.Option<PhraseNote["status"]> =>
  Option.liftPredicate(status, (value): value is PhraseNote["status"] => value !== "pending");

export abstract class NoteStore extends PhraseStore {
  public phraseNotes(phrases: readonly string[]): readonly PhraseNote[] {
    return inChunks(phrases, (chunk) => {
      const rows = this.db
        .select()
        .from(phraseNote)
        .where(and(inArray(phraseNote.phrase, [...chunk]), ne(phraseNote.status, "pending")))
        .all();
      return pipe(
        rows,
        Array.flatMap(({ phrase, status, sealed, examples }) =>
          pipe(
            Option.toArray(settledOf(status)),
            Array.map((settled) => ({
              phrase,
              status: settled,
              sealed,
              examples: examplesOf(examples),
            })),
          ),
        ),
      );
    });
  }

  public claimPhraseNotes({ phrases, now }: NoteClaim): readonly string[] {
    const taken = or(
      inArray(phraseNote.status, SETTLED_NOTES),
      gte(phraseNote.updatedAt, now - CLAIM_MS),
    );
    const settled = new Set(
      inChunks(phrases, (chunk) => {
        const rows = this.db
          .select({ phrase: phraseNote.phrase })
          .from(phraseNote)
          .where(and(inArray(phraseNote.phrase, [...chunk]), taken))
          .all();
        return pipe(
          rows,
          Array.map(({ phrase }) => phrase),
        );
      }),
    );
    const claimed = pipe(
      phrases,
      Array.filter((phrase) => !settled.has(phrase)),
    );
    for (const phrase of claimed) {
      const pending = {
        status: "pending" as const,
        sealed: Option.getOrNull(Option.none<string>()),
        examples: "",
        updatedAt: now,
      };
      this.db
        .insert(phraseNote)
        .values({ phrase, ...pending })
        .onConflictDoUpdate({ target: phraseNote.phrase, set: pending })
        .run();
    }
    return claimed;
  }

  public savePhraseNotes(notes: readonly PhraseNote[], now: number): void {
    for (const { phrase, status, sealed, examples } of notes) {
      const note = {
        status,
        sealed,
        examples: pipe(examples, Array.join(EXAMPLE_SEPARATOR)),
        updatedAt: now,
      };
      this.db
        .insert(phraseNote)
        .values({ phrase, ...note })
        .onConflictDoUpdate({ target: phraseNote.phrase, set: note })
        .run();
    }
  }

  protected override forgetPhrases(column: PhraseColumn, values: readonly string[]): void {
    super.forgetPhrases(column, values);
    if (column !== "messageId") {
      this.db.delete(phraseNote).where(gte(phraseNote.updatedAt, NEVER)).run();
      return;
    }
    const removed = new Set(values);
    const stale = pipe(
      this.db
        .select({ phrase: phraseNote.phrase, examples: phraseNote.examples })
        .from(phraseNote)
        .all(),
      Array.filter(({ examples }) =>
        pipe(
          examplesOf(examples),
          Array.some((id) => removed.has(id)),
        ),
      ),
      Array.map(({ phrase }) => phrase),
    );
    deleteIn({ db: this.db, table: phraseNote, column: phraseNote.phrase, values: stale });
  }

  public phraseSamples({ phrases, channelIds }: SampleRequest): readonly PhraseSamples[] {
    return pipe(
      phrases,
      Array.map((phrase) => {
        const samples = pipe(
          this.uses.recent({ phrase, channelIds, scan: SAMPLE_SCAN }),
          spreadOf,
          Array.flatMap(({ messageId }) => Option.toArray(this.sampleAround(messageId))),
        );
        return { phrase, samples };
      }),
    );
  }

  private sampleAround(messageId: string): Option.Option<NoteSample> {
    return Option.fromUndefinedOr(
      this.db.select(SEALED_COLUMNS).from(guildMessage).where(eq(guildMessage.id, messageId)).get(),
    ).pipe(
      Option.map((use) => ({
        before: pipe(this.neighbours(use, "before"), Array.reverse),
        use,
        after: this.neighbours(use, "after"),
      })),
    );
  }

  private neighbours(use: SealedMessage, side: MessageSide): readonly SealedMessage[] {
    const sameChannel = eq(guildMessage.channelId, use.channelId);
    if (side === "before") {
      return this.db
        .select(SEALED_COLUMNS)
        .from(guildMessage)
        .where(and(sameChannel, lt(guildMessage.createdAt, use.createdAt)))
        .orderBy(desc(guildMessage.createdAt))
        .limit(AROUND)
        .all();
    }
    return this.db
      .select(SEALED_COLUMNS)
      .from(guildMessage)
      .where(and(sameChannel, gt(guildMessage.createdAt, use.createdAt)))
      .orderBy(asc(guildMessage.createdAt))
      .limit(AROUND)
      .all();
  }

  public releasePhraseNotes(phrases: readonly string[]): void {
    deleteIn({
      db: this.db,
      table: phraseNote,
      column: phraseNote.phrase,
      values: phrases,
      only: eq(phraseNote.status, "pending"),
    });
  }
}
