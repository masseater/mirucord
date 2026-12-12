import type { CallToolResult } from "@modelcontextprotocol/server";
import {
  Array,
  DateTime,
  Effect,
  Option,
  Order,
  pipe,
  Record,
  Schema,
  String as Str,
} from "effect";

import { openGuildKey, openMember } from "#/crypto/index.server";
import { loadRoleField } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";
import type { StoredMember } from "#/guild-message/index.server";
import {
  FIRST_OFFSET,
  Ids,
  MemberLimit,
  memberLimitOf,
  Offset,
  structuredResult,
  toolRegistration,
} from "#/mcp";
import { CONSENT, ConsentOutput } from "#/scope";
import { withScope } from "#/scope/index.server";
import type { GuildScope } from "#/scope/index.server";

import { linkedAccountsOf } from "./linked-accounts.server.ts";

/** @hime5 web.features.list-members.api.list-members-server.linked-account */
const LinkedAccount = Schema.Struct({
  type: Schema.String,
  name: Schema.String,
  verified: Schema.Boolean.annotate({ description: "Discord checked they own it" }),
  publishedAt: Schema.String,
});

/** @hime5 web.features.list-members.api.list-members-server.list-members-input */
const ListMembersInput = Schema.Struct({
  serverId: Schema.String,
  userIds: Schema.optionalKey(
    Ids.annotate({
      description:
        "From a message's authorId or mentions. Includes people who left unless includeLeft is false",
    }),
  ),
  query: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "Matches the user name, display name or nickname, ignoring case",
    }),
  ),
  includeLeft: Schema.optionalKey(Schema.Boolean),
  limit: Schema.optionalKey(MemberLimit),
  offset: Offset,
});

/** @hime5 web.features.list-members.api.list-members-server.member */
const Member = Schema.Struct({
  id: Schema.String,
  username: Schema.String,
  globalName: Schema.NullOr(Schema.String),
  nick: Schema.NullOr(Schema.String),
  roles: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  bot: Schema.Boolean,
  joinedAt: Schema.NullOr(Schema.String),
  leftAt: Schema.NullOr(Schema.String),
  linkedAccounts: Schema.Array(LinkedAccount).annotate({
    description:
      "Accounts on other services the member chose to show in the dashboard. Empty for people who left",
  }),
});

/** @hime5 web.features.list-members.api.list-members-server.list-members-output */
const ListMembersOutput = Schema.Struct({
  ingest: ConsentOutput,
  total: Schema.Int,
  members: Schema.Array(Member),
});

/** @hime5 web.features.list-members.api.list-members-server.list-members-tool */
const LIST_MEMBERS_TOOL = {
  name: "list_members",
  title: "List members",
  description: "List a server's members as Discord shows them, oldest join first.",
  outputSchema: ListMembersOutput.pipe(Schema.toStandardSchemaV1, Schema.toStandardJSONSchemaV1),
  inputSchema: ListMembersInput.pipe(Schema.toStandardSchemaV1, Schema.toStandardJSONSchemaV1),
};

type MemberView = (typeof ListMembersOutput.Type)["members"][number];

/** @hime5 web.features.list-members.api.list-members-server.member-request */
type MemberRequest = Readonly<{ scope: GuildScope; input: typeof ListMembersInput.Type }>;

const isoOf = (at: number | null): string | null =>
  Option.getOrNull(
    Option.fromNullOr(at).pipe(
      Option.map((millis) => DateTime.formatIso(DateTime.makeUnsafe(millis))),
    ),
  );

const byJoined = Order.combine(
  Order.mapInput(Option.makeOrder(Order.Number), ({ joinedAt }: StoredMember) =>
    Option.fromNullOr(joinedAt),
  ),
  Order.mapInput(Order.String, ({ userId }: StoredMember) => userId),
);

const matchesQuery =
  (query: string) =>
  ({ username, globalName, nick }: MemberView): boolean =>
    pipe(
      [username, globalName, nick],
      Array.flatMap((name) => Option.toArray(Option.fromNullOr(name))),
      Array.some((name) => Str.includes(Str.toLowerCase(query))(Str.toLowerCase(name))),
    );

const viewsOf = (
  { scope }: MemberRequest,
  stored: readonly StoredMember[],
): Effect.Effect<readonly MemberView[], never, Database> =>
  Effect.gen(function* views() {
    const { guildId, wrappedKey } = scope.guild;
    const key = yield* openGuildKey(wrappedKey);
    const roleNames = yield* loadRoleField({ guildId, pick: ({ name }) => name });
    const roleOf = (id: string): MemberView["roles"] =>
      Option.match(Record.get(roleNames, id), {
        onNone: () => [],
        onSome: (name) => [{ id, name }],
      });
    const rolesOf = (ids: readonly string[]): MemberView["roles"] =>
      pipe(ids, Array.flatMap(roleOf));
    return yield* Effect.forEach(
      stored,
      (member) =>
        openMember(member.sealed, key, { guildId, userId: member.userId }).pipe(
          Effect.map((profile): MemberView => ({
            id: member.userId,
            username: profile.username,
            globalName: profile.globalName,
            nick: profile.nick,
            roles: rolesOf(member.roles),
            bot: member.bot,
            joinedAt: isoOf(member.joinedAt),
            leftAt: isoOf(member.leftAt),
            linkedAccounts: [],
          })),
        ),
      { concurrency: 1 },
    );
  });

const pageOf = <Item>(items: readonly Item[], { input }: MemberRequest): readonly Item[] => {
  const offset = Option.getOrElse(Option.fromUndefinedOr(input.offset), () => FIRST_OFFSET);
  return items.slice(offset, offset + memberLimitOf(input.limit));
};

const storedMembers = ({ scope, input }: MemberRequest): Effect.Effect<readonly StoredMember[]> => {
  const userIds = Option.fromUndefinedOr(input.userIds);
  return Effect.promise(() =>
    guildStore(scope.guild.guildId).readMembers({
      userIds: Option.getOrNull(userIds),
      includeLeft: Option.getOrElse(Option.fromUndefinedOr(input.includeLeft), () =>
        Option.isSome(userIds),
      ),
    }),
  ).pipe(Effect.map((members) => Array.sort(members, byJoined)));
};

const withLinkedAccounts = (
  members: readonly MemberView[],
): Effect.Effect<readonly MemberView[], never, Database> =>
  linkedAccountsOf(
    pipe(
      members,
      Array.filter(({ leftAt }) => leftAt === null),
      Array.map(({ id }) => id),
    ),
  ).pipe(
    Effect.map((linked) =>
      pipe(
        members,
        Array.map((member) => ({
          ...member,
          linkedAccounts: Option.getOrElse(Record.get(linked, member.id), () => []),
        })),
      ),
    ),
  );

const membersOf = (
  request: MemberRequest,
): Effect.Effect<typeof ListMembersOutput.Type, never, Database> =>
  storedMembers(request).pipe(
    Effect.flatMap((sorted) =>
      Option.match(Option.fromUndefinedOr(request.input.query), {
        onNone: () =>
          viewsOf(request, pageOf(sorted, request)).pipe(
            Effect.map((members) => ({ total: sorted.length, members })),
          ),
        onSome: (query) =>
          viewsOf(request, sorted).pipe(
            Effect.map((views) => {
              const matched = pipe(views, Array.filter(matchesQuery(query)));
              return { total: matched.length, members: pageOf(matched, request) };
            }),
          ),
      }),
    ),
    Effect.flatMap((found) =>
      withLinkedAccounts(found.members).pipe(
        Effect.map((members) => ({ ingest: "consented" as const, total: found.total, members })),
      ),
    ),
  );

const listMembers =
  (discordUserId: string) =>
  (input: typeof ListMembersInput.Type): Promise<CallToolResult> =>
    withScope({ guildId: input.serverId, discordUserId })((scope) => {
      if (scope.guild.consent !== CONSENT.consented) {
        return structuredResult({
          ingest: CONSENT.notConsented,
          total: 0,
          members: [],
        } satisfies typeof ListMembersOutput.Type);
      }
      return membersOf({ scope, input }).pipe(Effect.flatMap(structuredResult));
    });

export const registerListMembers = toolRegistration({ ...LIST_MEMBERS_TOOL, handler: listMembers });
