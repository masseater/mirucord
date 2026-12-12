import { env } from "cloudflare:workers";
import { Array, Effect, pipe } from "effect";

import { query, linkedAccount } from "#/db/index.server";
import type { Database } from "#/db/index.server";

/** @hime5 web.test.features.list-members.api.linked-seed-support.seed-link */
export type SeedLink = Readonly<{
  discordUserId: string;
  type: string;
  name: string;
  verified: boolean;
  publishedAt: number;
}>;

/** @hime5 web.test.features.list-members.api.linked-seed-support.insert-user */
const INSERT_USER =
  "INSERT INTO user (id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)";

/** @hime5 web.test.features.list-members.api.linked-seed-support.seeded-at */
const SEEDED_AT = 1;

const accountUserOf = (discordUserId: string): string => `user-${discordUserId}`;

export const seedLinkedAccounts = (
  links: readonly SeedLink[],
): Effect.Effect<void, never, Database> => {
  const owners = pipe(
    links,
    Array.map(({ discordUserId }) => accountUserOf(discordUserId)),
    Array.dedupe,
    Array.map((id) =>
      env.DB.prepare(INSERT_USER).bind(id, id, `${id}@users.discord.invalid`, SEEDED_AT, SEEDED_AT),
    ),
  );
  const rows = pipe(
    links,
    Array.map(({ discordUserId, type, name, verified, publishedAt }) => ({
      userId: accountUserOf(discordUserId),
      discordUserId,
      type,
      name,
      verified,
      publishedAt,
    })),
  );
  return Effect.promise(() => env.DB.batch(owners)).pipe(
    Effect.andThen(query((db) => db.insert(linkedAccount).values(rows))),
    Effect.asVoid,
  );
};
