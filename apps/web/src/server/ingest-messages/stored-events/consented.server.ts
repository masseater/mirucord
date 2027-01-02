import { Effect, Option } from "effect";

import { wrappedKeyOf } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { loadConsentDetail } from "#/scope/index.server";

const consentedKey = (guildId: string): Effect.Effect<Option.Option<string>, never, Database> =>
  loadConsentDetail(guildId).pipe(
    Effect.flatMap(({ status }) => {
      if (status === "granted") {
        return wrappedKeyOf(guildId);
      }
      return Effect.succeedNone;
    }),
  );

export const whenConsented =
  (guildId: string) =>
  <Failure>(
    use: (wrappedKey: string) => Effect.Effect<void, Failure>,
  ): Effect.Effect<void, Failure, Database> =>
    consentedKey(guildId).pipe(
      Effect.flatMap(Option.match({ onNone: () => Effect.void, onSome: use })),
    );
