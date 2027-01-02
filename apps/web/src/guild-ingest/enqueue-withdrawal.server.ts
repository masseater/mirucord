import { env } from "cloudflare:workers";
import { Effect } from "effect";

export const enqueueWithdrawal = (guildId: string): Effect.Effect<void> =>
  Effect.promise(() => env.INGEST.send({ kind: "withdraw", guildId }));
