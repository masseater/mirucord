import { Array, Clock, Effect, Option, pipe } from "effect";

import { erasedAuthorIds } from "./erased-authors.server.ts";
import { atomicGuild } from "./guild-database.server.ts";
import type { InGuild } from "./guild-database.server.ts";
import { backfillPhrases } from "./message-store/index.server.ts";
import { RelationStore } from "./relations/index.server.ts";
import type { ExtractedPhrases, PhraseRequest, PhraseStatsLookup } from "./store-types.ts";
import { vectorLedger } from "./vectors/index.server.ts";
import type { Coverage } from "./vectors/index.server.ts";

const idsOf = (extracted: readonly ExtractedPhrases[]): readonly string[] =>
  pipe(
    extracted,
    Array.map(({ message }) => message.id),
  );

export class GuildArchive extends RelationStore {
  public phraseStats({
    guildId,
    visibility,
    now,
  }: PhraseRequest): Promise<Readonly<{ lookup: PhraseStatsLookup }>> {
    const claimed = Effect.all(
      {
        lookup: this.lookupStats(visibility, now),
        due: this.claimBackfill(guildId, now),
      },
      { concurrency: 1 },
    );
    return this.inGuild(
      claimed.pipe(
        Effect.tap(({ due }) =>
          Effect.when(
            Effect.promise(() => this.ctx.storage.setAlarm(now)),
            Effect.succeed(due),
          ),
        ),
        Effect.map(({ lookup }) => ({ lookup })),
      ),
    );
  }

  #writePhrases(extracted: readonly ExtractedPhrases[]): InGuild<void> {
    return Effect.all(
      {
        erased: erasedAuthorIds,
        marked: this.markExtracted(idsOf(extracted)),
      },
      { concurrency: 1 },
    ).pipe(
      Effect.flatMap(({ erased, marked }) => {
        const gone = new Set(erased);
        return this.recordPhrases(
          pipe(
            extracted,
            Array.filter(({ message }) => marked.has(message.id) && !gone.has(message.authorId)),
          ),
        );
      }),
      Effect.andThen(this.countWrites(extracted.length)),
      Effect.andThen(this.forgetStats()),
    );
  }

  public writePhrases(extracted: readonly ExtractedPhrases[]): Promise<void> {
    return this.atomically(this.#writePhrases(extracted));
  }

  public vectorCoverage(): Promise<Coverage> {
    return this.inGuild(vectorLedger.coverage);
  }

  public refreshVectors(): Promise<void> {
    return this.inGuild(
      Clock.currentTimeMillis.pipe(Effect.flatMap((now) => this.search.scheduleAt(now))),
    );
  }

  public override alarm(): Promise<void> {
    const phrases = this.ledger.of.pipe(
      Effect.flatMap(({ guildId: claimed }) =>
        Option.match(Option.fromNullOr(claimed), {
          onNone: () => Effect.void,
          onSome: (guildId) =>
            backfillPhrases({
              guildId,
              unphrased: (now, limit) => this.ledger.unphrased(now, limit),
              writePhrases: (extracted) => atomicGuild(this.#writePhrases(extracted)),
              again: (at) => this.search.scheduleAt(at),
            }),
        }),
      ),
    );
    const published = phrases.pipe(
      Effect.andThen(this.search.publish("due")),
      Effect.andThen(this.search.vectors()),
    );
    return this.inGuild(published);
  }
}
