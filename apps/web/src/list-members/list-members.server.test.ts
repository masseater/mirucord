import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { Array, DateTime, Effect, Option, pipe, Schema } from "effect";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import {
  discordMembers,
  GUILD_A,
  GUILD_B,
  MEMBER_ROLE,
  seedMembers,
  seedScenario,
  userToolCaller,
} from "#/guild-message/index.test.support";
import { withDatabase } from "#/test-support/index.test.support";

import { seedLinkedAccounts } from "./linked-seed.test.support.ts";
import { registerListMembers } from "./list-members.server.ts";

const callTool = userToolCaller([registerListMembers]);

/** @hime5 web.test.features.list-members.api.list-members-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-members.api.list-members-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-members.api.list-members-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.list-members.api.list-members-server.role-name */
const ROLE_NAME = "メンバー";
/** @hime5 web.test.features.list-members.api.list-members-server.joined */
const JOINED = DateTime.makeUnsafe("2026-09-01T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.later */
const LATER = DateTime.makeUnsafe("2026-09-10T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.left */
const LEFT = DateTime.makeUnsafe("2026-10-20T00:00:00Z");
/** @hime5 web.test.features.list-members.api.list-members-server.still-here */
const STILL_HERE = Option.getOrNull(Option.none<number>());
/** @hime5 web.test.features.list-members.api.list-members-server.no-nick */
const NO_NICK = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.list-members.api.list-members-server.member */
const Member = Schema.Struct({
  id: Schema.String,
  nick: Schema.NullOr(Schema.String),
  roles: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  leftAt: Schema.NullOr(Schema.String),
  linkedAccounts: Schema.Array(Schema.Struct({ type: Schema.String, name: Schema.String })),
});
/** @hime5 web.test.features.list-members.api.list-members-server.members */
const Members = Schema.Struct({
  ingest: Schema.String,
  total: Schema.Int,
  members: Schema.Array(Member),
});
const decodeMembers = Schema.decodeUnknownEffect(Members);

const listMembers = (args: Readonly<Record<string, unknown>>): Effect.Effect<typeof Members.Type> =>
  callTool({ name: "list_members", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
    Effect.flatMap(decodeMembers),
    Effect.orDie,
  );

/** @hime5 web.test.features.list-members.api.list-members-server.seeded */
const seeded = seedMembers({
  guildId: GUILD_A,
  members: [
    {
      userId: BOB,
      username: "bob",
      nick: NO_NICK,
      roles: [],
      joinedAt: DateTime.toEpochMillis(LATER),
      leftAt: STILL_HERE,
    },
    {
      userId: ALICE,
      username: "alice",
      nick: "ありす",
      roles: [MEMBER_ROLE],
      joinedAt: DateTime.toEpochMillis(JOINED),
      leftAt: STILL_HERE,
    },
    {
      userId: CAROL,
      username: "carol",
      nick: NO_NICK,
      roles: [],
      joinedAt: STILL_HERE,
      leftAt: DateTime.toEpochMillis(LEFT),
    },
  ],
  roleNames: { [MEMBER_ROLE]: ROLE_NAME },
  updatedAt: DateTime.toEpochMillis(LATER),
});

/** @hime5 web.test.features.list-members.api.list-members-server.network */
const network = setupNetwork();

/** @hime5 web.test.features.list-members.api.list-members-server.linked */
const LINKED = [
  {
    discordUserId: ALICE,
    type: "github",
    name: "alice-dev",
    verified: true,
    publishedAt: 1,
  },
];

/** @hime5 web.test.features.list-members.api.list-members-server.seed-all */
const seedAll = seeded.pipe(Effect.andThen(seedLinkedAccounts(LINKED)));

beforeAll(() => {
  network.enable();
  network.use(discordMembers);
  return seedScenario().then(() => Effect.runPromise(seedAll.pipe(withDatabase)));
});

afterAll(() => {
  network.disable();
});

const idsOf = (members: readonly Readonly<{ id: string }>[]): readonly string[] =>
  pipe(
    members,
    Array.map(({ id }) => id),
  );

it.effect("lists the members still in the server, earliest join first, with role names", () =>
  Effect.gen(function* directory() {
    const { total, members } = yield* listMembers({ serverId: GUILD_A });

    expect({ total, ids: idsOf(members) }).toStrictEqual({ total: 2, ids: [ALICE, BOB] });
    expect(
      Array.head(members).pipe(Option.map(({ nick, roles }) => ({ nick, roles }))),
    ).toStrictEqual(Option.some({ nick: "ありす", roles: [{ id: MEMBER_ROLE, name: ROLE_NAME }] }));
  }),
);

it.effect("finds members by any of their names", () =>
  Effect.gen(function* byName() {
    const { members: byUsername } = yield* listMembers({ serverId: GUILD_A, query: "BO" });
    const { members: byNick } = yield* listMembers({ serverId: GUILD_A, query: "ありす" });

    expect({ byUsername: idsOf(byUsername), byNick: idsOf(byNick) }).toStrictEqual({
      byUsername: [BOB],
      byNick: [ALICE],
    });
  }),
);

it.effect("looks up people by ID, including those who left", () =>
  Effect.gen(function* byId() {
    const { members } = yield* listMembers({ serverId: GUILD_A, userIds: [CAROL] });

    expect(
      pipe(
        members,
        Array.map(({ id, leftAt }) => ({ id, leftAt })),
      ),
    ).toStrictEqual([{ id: CAROL, leftAt: DateTime.formatIso(LEFT) }]);
  }),
);

it.effect("returns no members before the admin consents", () =>
  Effect.gen(function* notConsented() {
    const { ingest, members } = yield* listMembers({ serverId: GUILD_B });

    expect({ ingest, members }).toStrictEqual({ ingest: "notConsented", members: [] });
  }),
);

it.effect("carries the accounts each current member chose to show", () =>
  Effect.gen(function* linked() {
    const { members } = yield* listMembers({ serverId: GUILD_A });

    expect(
      pipe(
        members,
        Array.map(({ id, linkedAccounts }) => ({ id, linkedAccounts })),
      ),
    ).toStrictEqual([
      { id: ALICE, linkedAccounts: [{ type: "github", name: "alice-dev" }] },
      { id: BOB, linkedAccounts: [] },
    ]);
  }),
);
