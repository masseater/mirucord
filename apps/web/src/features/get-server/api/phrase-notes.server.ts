import { Array, DateTime, Effect, Option, pipe } from "effect";
import { fromUint8Array, toUint8Array } from "js-base64";

import { annotatePhrase } from "#/features/get-server/api/phrase-annotate.server";
import type { Note, NoteSubject } from "#/features/get-server/api/phrase-annotate.server";
import { preparedOf } from "#/features/get-server/api/phrase-samples.server";
import type { Prepared } from "#/features/get-server/api/phrase-samples.server";
import { openBytes, sealBytes } from "#/shared/crypto/index.server";
import { guildStore } from "#/shared/guild-message/index.server";
import type { PhraseNote } from "#/shared/guild-message/index.server";

/** @hime5 web.features.get-server.api.phrase-notes-server.concurrency */
const CONCURRENCY = 16;
/** @hime5 web.features.get-server.api.phrase-notes-server.no-note */
const NO_NOTE = Option.getOrNull(Option.none<string>());

/** @hime5 web.features.get-server.api.phrase-notes-server.text-encoder */
const textEncoder = new TextEncoder();
/** @hime5 web.features.get-server.api.phrase-notes-server.text-decoder */
const textDecoder = new TextDecoder();

/** @hime5 web.features.get-server.api.phrase-notes-server.notes-request */
export type NotesRequest = Readonly<{
  guildId: string;
  key: CryptoKey;
  channelIds: readonly string[];
  subjects: readonly NoteSubject[];
}>;

const contextFor = (guildId: string, phrase: string): string => `phrase-note:${guildId}:${phrase}`;

type Settled = Exclude<Note, Readonly<{ status: "unknown" }>>;

const shownOf = (note: Settled): Option.Option<string> => {
  if (note.status === "common") {
    return Option.none();
  }
  return Option.fromNullOr(note.note);
};

const sealNote = (
  { guildId, key }: NotesRequest,
  phrase: string,
  note: Option.Option<string>,
): Effect.Effect<string | null> =>
  Option.match(note, {
    onNone: () => Effect.succeed(NO_NOTE),
    onSome: (text) =>
      sealBytes({
        bytes: textEncoder.encode(text),
        key,
        context: contextFor(guildId, phrase),
      }).pipe(Effect.map((sealed) => fromUint8Array(sealed))),
  });

const openNote = (
  { guildId, key }: NotesRequest,
  { phrase, status, sealed }: PhraseNote,
): Effect.Effect<readonly [string, Note]> => {
  if (status === "common") {
    return Effect.succeed([phrase, { status }]);
  }
  return Option.match(Option.fromNullOr(sealed), {
    onNone: () => Effect.succeed([phrase, { status, note: NO_NOTE }]),
    onSome: (bytes) =>
      openBytes({ bytes: toUint8Array(bytes), key, context: contextFor(guildId, phrase) }).pipe(
        Effect.map((opened) => [phrase, { status, note: textDecoder.decode(opened) }]),
      ),
  });
};

const storedOf = (
  request: NotesRequest,
  { input, examples }: Prepared,
  note: Settled,
): Effect.Effect<PhraseNote> =>
  sealNote(request, input.phrase, shownOf(note)).pipe(
    Effect.map((sealed) => ({ phrase: input.phrase, status: note.status, sealed, examples })),
  );

const isSettled = (note: Note): note is Settled => note.status !== "unknown";

const generateAll = Effect.fn("generatePhraseNotes")(function* generateAll(
  request: NotesRequest,
  claimed: readonly NoteSubject[],
  now: number,
) {
  const store = guildStore(request.guildId);
  const prepared = yield* preparedOf({ ...request, claimed });
  const generated = yield* Effect.forEach(
    prepared,
    (sample) => annotatePhrase(sample.input).pipe(Effect.map((note) => ({ sample, note }))),
    { concurrency: CONCURRENCY },
  );
  const settled = pipe(
    generated,
    Array.flatMap(({ sample, note }) =>
      pipe(
        note,
        Option.filter(isSettled),
        Option.toArray,
        Array.map((value) => ({ sample, note: value })),
      ),
    ),
  );
  const stored = yield* Effect.forEach(
    settled,
    ({ sample, note }) => storedOf(request, sample, note),
    {
      concurrency: 1,
    },
  );
  const failed = pipe(
    generated,
    Array.filter(({ note }) => Option.isNone(note)),
    Array.map(({ sample }) => sample.input.phrase),
  );
  yield* Effect.promise(() =>
    Promise.all([store.savePhraseNotes(stored, now), store.releasePhraseNotes(failed)]),
  );
  return pipe(
    settled,
    Array.map(({ sample, note }): readonly [string, Note] => [sample.input.phrase, note]),
  );
});

export const phraseNotesOf = Effect.fn("phraseNotes")(function* phraseNotes(request: NotesRequest) {
  const store = guildStore(request.guildId);
  const phrases = pipe(
    request.subjects,
    Array.map(({ phrase }) => phrase),
  );
  const existing = yield* Effect.promise(() => store.phraseNotes(phrases));
  const opened = yield* Effect.forEach(existing, (note) => openNote(request, note), {
    concurrency: 1,
  });
  const known = new Set(
    pipe(
      existing,
      Array.map(({ phrase }) => phrase),
    ),
  );
  const now = yield* DateTime.now.pipe(Effect.map(DateTime.toEpochMillis));
  const claimed = yield* Effect.promise(() =>
    store.claimPhraseNotes({
      phrases: pipe(
        phrases,
        Array.filter((phrase) => !known.has(phrase)),
      ),
      now,
    }),
  ).pipe(Effect.map((claimedPhrases) => new Set(claimedPhrases)));
  const generated = yield* generateAll(
    request,
    pipe(
      request.subjects,
      Array.filter(({ phrase }) => claimed.has(phrase)),
    ),
    now,
  );
  return new Map<string, Note>([...opened, ...generated]);
});
