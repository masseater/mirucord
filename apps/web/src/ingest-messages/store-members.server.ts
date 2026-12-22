import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { Clock, DateTime, Effect, Option } from "effect";

import { openGuildKey, sealMember } from "#/crypto/index.server";
import type { Database } from "#/db/index.server";
import { listGuildMembers } from "#/discord/index.server";
import type { DiscordGuildMember, DiscordRequestError } from "#/discord/index.server";
import { guildStore } from "#/guild-message/index.server";
import type { MemberWrite } from "#/guild-message/index.server";

import { whenConsented } from "./consented.server.ts";

type DepartJob = Extract<Parameters<typeof isGuildJob>[0], { readonly kind: "depart" }>;
type MembersJob = Extract<Parameters<typeof isGuildJob>[0], { readonly kind: "members" }>;

type StoredMemberRow = MemberWrite["members"][number];

/** @hime5 web.features.ingest-messages.api.store-members-server.member-save */
type MemberSave = Readonly<{
  guildId: string;
  members: readonly DiscordGuildMember[];
  coverage: MemberWrite["coverage"];
}>;

const storedRowOf =
  (guildId: string, key: CryptoKey) =>
  ({ user, nick, roles, joined_at }: DiscordGuildMember): Effect.Effect<StoredMemberRow> =>
    sealMember(
      {
        username: user.username,
        globalName: Option.getOrNull(Option.fromNullishOr(user.global_name)),
        nick: Option.getOrNull(Option.fromNullishOr(nick)),
      },
      key,
      { guildId, userId: user.id },
    ).pipe(
      Effect.map((sealed) => ({
        userId: user.id,
        sealed,
        roles,
        bot: user.bot === true,
        joinedAt: Option.getOrNull(
          Option.fromNullishOr(joined_at).pipe(Option.map(DateTime.toEpochMillis)),
        ),
      })),
    );

const saveWith = (
  { guildId, members, coverage }: MemberSave,
  wrappedKey: string,
): Effect.Effect<void> =>
  Effect.gen(function* save() {
    const key = yield* openGuildKey(wrappedKey);
    const rows = yield* Effect.forEach(members, storedRowOf(guildId, key), { concurrency: 1 });
    const now = yield* Clock.currentTimeMillis;
    yield* Effect.promise(() => guildStore(guildId).saveMembers({ members: rows, now, coverage }));
    yield* Effect.logInfo("Members stored").pipe(
      Effect.annotateLogs({ guildId, members: rows.length, coverage }),
    );
  });

export const syncMembers = (guildId: string): Effect.Effect<void, DiscordRequestError, Database> =>
  whenConsented(guildId)((wrappedKey) =>
    listGuildMembers(guildId).pipe(
      Effect.flatMap((members) => saveWith({ guildId, members, coverage: "complete" }, wrappedKey)),
    ),
  ).pipe(Effect.withSpan("syncMembers", { attributes: { guildId } }));

export const storeGatewayMembers = ({
  guildId,
  members,
}: MembersJob): Effect.Effect<void, never, Database> =>
  whenConsented(guildId)((wrappedKey) =>
    saveWith({ guildId, members, coverage: "partial" }, wrappedKey),
  );

export const departGatewayMembers = ({
  guildId,
  userIds,
}: DepartJob): Effect.Effect<void, never, Database> =>
  whenConsented(guildId)(() =>
    Clock.currentTimeMillis.pipe(
      Effect.flatMap((now) =>
        Effect.promise(() => guildStore(guildId).departMembers(userIds, now)),
      ),
    ),
  );
