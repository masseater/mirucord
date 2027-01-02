import { env } from "cloudflare:workers";
import { Effect } from "effect";

export const enqueueMigration: Effect.Effect<void> = Effect.promise(() =>
  env.INGEST.send({ kind: "migrate" }),
);
