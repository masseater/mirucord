import { eq } from "drizzle-orm";
import { Array, Effect, Option } from "effect";

import { query, ingestConsent } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import type { ConsentDetail } from "./consent-detail.ts";

export const loadConsentDetail = (guildId: string): Effect.Effect<ConsentDetail, never, Database> =>
  query((db) => db.select().from(ingestConsent).where(eq(ingestConsent.guildId, guildId))).pipe(
    Effect.map((rows) =>
      Option.match(Array.head(rows), {
        onNone: (): ConsentDetail => ({ status: "awaiting" }),
        onSome: (row): ConsentDetail => {
          if (row.state === "withdrawing") {
            return { status: "withdrawing" };
          }
          return {
            status: "granted",
            grantedBy: row.grantedBy,
            grantedAt: row.grantedAt.getTime(),
            noticeChannelId: row.noticeChannelId,
          };
        },
      }),
    ),
  );
