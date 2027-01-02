import { and, asc, desc, eq, gt, gte, inArray, lt, ne, or } from "drizzle-orm";
import { Array, Duration, Effect, Option, pipe, String as Str } from "effect";

import type { MessageSide } from "#/discord/index.server";
import { deleteIn, inChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage, SEALED_COLUMNS } from "#/guild-message/guild-message.schema.ts";
import type {
  NoteSample,
  NoteStatus,
  PhraseNote,
  PhraseSamples,
  SealedMessage,
} from "#/guild-message/store-types.ts";

import { phraseNote } from "./phrase-note.schema.ts";
import { PhraseStore } from "./phrase-store.server.ts";
import type { PhraseColumn, PhraseUse } from "./phrase-use-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.store-types.note-claim */
export type NoteClaim = Readonly<{ phrases: readonly string[]; now: number }>;

/** @hime5 web.shared.guild-message.api.store-types.sample-request */
export type SampleRequest = Readonly<{ phrases: readonly string[]; channelIds: readonly string[] }>;

/** @hime5 web.shared.guild-message.api.note-store-server.example-separator */
const EXAMPLE_SEPARATOR = ",";
/** @hime5 web.shared.guild-message.api.note-store-server.never */
const NEVER = 0;
/** @hime5 web.shared.guild-message.api.note-store-server.claim-minutes */
const CLAIM_MINUTES = 3;
/** @hime5 web.shared.guild-message.api.note-store-server.claim-ms */
const CLAIM_MS = Duration.toMillis(Duration.minutes(CLAIM_MINUTES));
/** @hime5 web.shared.guild-message.api.note-store-server.first-sample */
const FIRST_SAMPLE = 0;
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
  ].slice(FIRST_SAMPLE, SAMPLES_PER_PHRASE);
};

const examplesOf = (examples: string): readonly string[] =>
  pipe(
    examples,
    Str.split(EXAMPLE_SEPARATOR),
    Array.filter((id) => id.length > NEVER),
  );

const settledOf = (status: NoteStatus): Option.Option<PhraseNote["status"]> =>
  Option.liftPredicate(status, (value): value is PhraseNote["status"] => value !== "pending");

const notesOf = (phrases: readonly string[]): InGuild<readonly PhraseNote[]> =>
  inChunks(phrases, (chunk) =>
    guildQuery((db) =>
      db
        .select()
        .from(phraseNote)
        .where(and(inArray(phraseNote.phrase, [...chunk]), ne(phraseNote.status, "pending"))),
    ).pipe(
      Effect.map(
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
      ),
    ),
  );

const settledPhrases = ({ phrases, now }: NoteClaim): InGuild<ReadonlySet<string>> => {
  const taken = or(
    inArray(phraseNote.status, SETTLED_NOTES),
    gte(phraseNote.updatedAt, now - CLAIM_MS),
  );
  return inChunks(phrases, (chunk) =>
    guildQuery((db) =>
      db
        .select({ phrase: phraseNote.phrase })
        .from(phraseNote)
        .where(and(inArray(phraseNote.phrase, [...chunk]), taken)),
    ),
  ).pipe(
    Effect.map(
      (rows): ReadonlySet<string> =>
        new Set(
          pipe(
            rows,
            Array.map(({ phrase }) => phrase),
          ),
        ),
    ),
  );
};

/** @hime5 web.shared.guild-message.api.note-store-server.note-row */
type NoteRow = Readonly<{
  status: NoteStatus;
  sealed: string | null;
  examples: string;
  updatedAt: number;
}>;

const upsertNote = (phrase: string, note: NoteRow): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(phraseNote)
      .values({ phrase, ...note })
      .onConflictDoUpdate({ target: phraseNote.phrase, set: note }),
  );

const claimNotes = (claim: NoteClaim): InGuild<readonly string[]> =>
  settledPhrases(claim).pipe(
    Effect.flatMap((settled) => {
      const claimed = pipe(
        claim.phrases,
        Array.filter((phrase) => !settled.has(phrase)),
      );
      const pending = {
        status: "pending" as const,
        sealed: Option.getOrNull(Option.none<string>()),
        examples: "",
        updatedAt: claim.now,
      };
      return Effect.forEach(claimed, (phrase) => upsertNote(phrase, pending), {
        concurrency: 1,
        discard: true,
      }).pipe(Effect.as(claimed));
    }),
  );

const forgetNotesOf = (values: readonly string[]): InGuild<void> => {
  const removed = new Set(values);
  return guildQuery((db) =>
    db.select({ phrase: phraseNote.phrase, examples: phraseNote.examples }).from(phraseNote),
  ).pipe(
    Effect.flatMap((rows) =>
      deleteIn({
        table: phraseNote,
        column: phraseNote.phrase,
        values: pipe(
          rows,
          Array.filter(({ examples }) =>
            pipe(
              examplesOf(examples),
              Array.some((id) => removed.has(id)),
            ),
          ),
          Array.map(({ phrase }) => phrase),
        ),
      }),
    ),
  );
};

const neighbours = (use: SealedMessage, side: MessageSide): InGuild<readonly SealedMessage[]> => {
  const sameChannel = eq(guildMessage.channelId, use.channelId);
  if (side === "before") {
    return guildQuery((db) =>
      db
        .select(SEALED_COLUMNS)
        .from(guildMessage)
        .where(and(sameChannel, lt(guildMessage.createdAt, use.createdAt)))
        .orderBy(desc(guildMessage.createdAt))
        .limit(AROUND),
    );
  }
  return guildQuery((db) =>
    db
      .select(SEALED_COLUMNS)
      .from(guildMessage)
      .where(and(sameChannel, gt(guildMessage.createdAt, use.createdAt)))
      .orderBy(asc(guildMessage.createdAt))
      .limit(AROUND),
  );
};

const sampleAround = (messageId: string): InGuild<Option.Option<NoteSample>> =>
  guildQuery((db) =>
    db.select(SEALED_COLUMNS).from(guildMessage).where(eq(guildMessage.id, messageId)).get(),
  ).pipe(
    Effect.flatMap((found) =>
      Option.fromUndefinedOr(found).pipe(
        Option.map((use) =>
          Effect.all(
            { before: neighbours(use, "before"), after: neighbours(use, "after") },
            { concurrency: 1 },
          ).pipe(
            Effect.map(({ before, after }) => ({ before: Array.reverse(before), use, after })),
          ),
        ),
        Effect.transposeOption,
      ),
    ),
  );

const notesForgotten = (column: PhraseColumn, values: readonly string[]): InGuild<void> => {
  if (column === "messageId") {
    return forgetNotesOf(values);
  }
  return guildQuery((db) => db.delete(phraseNote).where(gte(phraseNote.updatedAt, NEVER)));
};

export abstract class NoteStore extends PhraseStore {
  public phraseNotes(phrases: readonly string[]): Promise<readonly PhraseNote[]> {
    return this.inGuild(notesOf(phrases));
  }

  public claimPhraseNotes(claim: NoteClaim): Promise<readonly string[]> {
    return this.atomically(claimNotes(claim));
  }

  public savePhraseNotes(notes: readonly PhraseNote[], now: number): Promise<void> {
    return this.atomically(
      Effect.forEach(
        notes,
        ({ phrase, status, sealed, examples }) =>
          upsertNote(phrase, {
            status,
            sealed,
            examples: pipe(examples, Array.join(EXAMPLE_SEPARATOR)),
            updatedAt: now,
          }),
        { concurrency: 1, discard: true },
      ),
    );
  }

  protected override forgetPhrases(column: PhraseColumn, values: readonly string[]): InGuild<void> {
    return super.forgetPhrases(column, values).pipe(Effect.andThen(notesForgotten(column, values)));
  }

  public phraseSamples({ phrases, channelIds }: SampleRequest): Promise<readonly PhraseSamples[]> {
    return this.inGuild(
      Effect.forEach(
        phrases,
        (phrase) =>
          this.uses.recent({ phrase, channelIds, scan: SAMPLE_SCAN }).pipe(
            Effect.flatMap((uses) =>
              Effect.forEach(spreadOf(uses), ({ messageId }) => sampleAround(messageId), {
                concurrency: 1,
              }),
            ),
            Effect.map((found) => ({ phrase, samples: Array.getSomes(found) })),
          ),
        { concurrency: 1 },
      ),
    );
  }

  public releasePhraseNotes(phrases: readonly string[]): Promise<void> {
    return this.inGuild(
      deleteIn({
        table: phraseNote,
        column: phraseNote.phrase,
        values: phrases,
        only: eq(phraseNote.status, "pending"),
      }),
    );
  }
}
