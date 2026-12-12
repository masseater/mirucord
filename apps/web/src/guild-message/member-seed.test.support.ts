import { runInDurableObject } from "cloudflare:test";
import { eq } from "drizzle-orm";
import { Effect, Option, Record, Schema } from "effect";

import { sealMember } from "#/crypto/index.server";
import { query, role } from "#/db/index.server";
import type { Database } from "#/db/index.server";

import { guildKeys } from "./scenario.test.support.ts";
import { guildStore } from "./store-stub.server.ts";

/** @hime5 web.test.shared.guild-message.api.member-seed-support.seed-member */
export type SeedMember = Readonly<{
  userId: string;
  username: string;
  nick: string | null;
  roles: readonly string[];
  joinedAt: number | null;
  leftAt: number | null;
}>;

/** @hime5 web.test.shared.guild-message.api.member-seed-support.member-seed */
export type MemberSeed = Readonly<{
  guildId: string;
  members: readonly SeedMember[];
  roleNames: Readonly<Record<string, string>>;
  updatedAt: number;
}>;

/** @hime5 web.test.shared.guild-message.api.member-seed-support.no-global-name */
const NO_GLOBAL_NAME = Option.getOrNull(Option.none<string>());
/** @hime5 web.test.shared.guild-message.api.member-seed-support.not-bot */
const NOT_BOT = 0;
const encodeRoles = Schema.encodeEffect(Schema.fromJsonString(Schema.Array(Schema.String)));
/** @hime5 web.test.shared.guild-message.api.member-seed-support.insert-member */
const INSERT_MEMBER =
  "INSERT INTO member (userId, sealed, roles, bot, joinedAt, leftAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)";

export const seedMembers = ({
  guildId,
  members,
  roleNames,
  updatedAt,
}: MemberSeed): Effect.Effect<void, never, Database> =>
  Effect.gen(function* seed() {
    const { key } = yield* guildKeys(guildId);
    const sealRow = ({
      username,
      nick,
      ...member
    }: SeedMember): Effect.Effect<readonly (string | number | null)[]> =>
      Effect.all(
        {
          sealed: sealMember({ username, globalName: NO_GLOBAL_NAME, nick }, key, {
            guildId,
            userId: member.userId,
          }),
          roles: encodeRoles(member.roles).pipe(Effect.orDie),
        },
        { concurrency: 1 },
      ).pipe(
        Effect.map(({ sealed, roles }) => [
          member.userId,
          sealed,
          roles,
          NOT_BOT,
          member.joinedAt,
          member.leftAt,
          updatedAt,
        ]),
      );
    const rows = yield* Effect.forEach(members, sealRow, { concurrency: 1 });
    yield* Effect.promise(() =>
      runInDurableObject(guildStore(guildId), (_store, state) => {
        for (const row of rows) {
          state.storage.sql.exec(INSERT_MEMBER, ...row);
        }
      }),
    );
    for (const [id, name] of Record.toEntries(roleNames)) {
      yield* query((db) => db.update(role).set({ name }).where(eq(role.id, id)));
    }
  });
