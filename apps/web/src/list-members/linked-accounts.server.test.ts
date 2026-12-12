import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { DateTime, Effect, Option, Schema } from "effect";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import {
  discordMembers,
  GUILD_A,
  seedMembers,
  seedScenario,
  userToolCaller,
} from "#/guild-message/index.test.support";
import type { SeedMember } from "#/guild-message/index.test.support";
import { withDatabase } from "#/test-support/index.test.support";

import { ListLinkedAccountsOutput } from "./linked-accounts-output.ts";
import { registerListLinkedAccounts } from "./linked-accounts.server.ts";
import { seedLinkedAccounts } from "./linked-seed.test.support.ts";
import type { SeedLink } from "./linked-seed.test.support.ts";

const callTool = userToolCaller([registerListLinkedAccounts]);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.alice */
const ALICE = "801";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.bob */
const BOB = "802";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.carol */
const CAROL = "803";
/** @hime5 web.test.features.list-members.api.linked-accounts-server.joined */
const JOINED = DateTime.makeUnsafe("2026-09-01T00:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.left */
const LEFT = DateTime.makeUnsafe("2026-10-20T00:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.published */
const PUBLISHED = DateTime.makeUnsafe("2026-11-02T09:00:00Z");
/** @hime5 web.test.features.list-members.api.linked-accounts-server.still-here */
const STILL_HERE = Option.getOrNull(Option.none<number>());
/** @hime5 web.test.features.list-members.api.linked-accounts-server.no-nick */
const NO_NICK = Option.getOrNull(Option.none<string>());

const memberOf = (userId: string, leftAt: number | null): SeedMember => ({
  userId,
  username: userId,
  nick: NO_NICK,
  roles: [],
  joinedAt: DateTime.toEpochMillis(JOINED),
  leftAt,
});

const linkOf = (discordUserId: string, type: string, name: string): SeedLink => ({
  discordUserId,
  type,
  name,
  verified: true,
  publishedAt: DateTime.toEpochMillis(PUBLISHED),
});

const linkView = (
  type: string,
  name: string,
): (typeof ListLinkedAccountsOutput.Type)["people"][number]["accounts"][number] => ({
  type,
  name,
  verified: true,
  publishedAt: DateTime.formatIso(PUBLISHED),
});

const decodePeople = Schema.decodeUnknownEffect(ListLinkedAccountsOutput);

const listLinkedAccounts = (
  args: Readonly<Record<string, unknown>>,
): Effect.Effect<typeof ListLinkedAccountsOutput.Type> =>
  callTool({ name: "list_linked_accounts", args }).pipe(
    Effect.map(({ structured }) => Option.getOrUndefined(structured)),
    Effect.flatMap(decodePeople),
    Effect.orDie,
  );

/** @hime5 web.test.features.list-members.api.linked-accounts-server.network */
const network = setupNetwork();

/** @hime5 web.test.features.list-members.api.linked-accounts-server.members */
const MEMBERS = [
  memberOf(ALICE, STILL_HERE),
  memberOf(BOB, DateTime.toEpochMillis(LEFT)),
  memberOf(CAROL, STILL_HERE),
];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.links */
const LINKS = [
  linkOf(ALICE, "steam", "alice_s"),
  linkOf(ALICE, "github", "alice"),
  linkOf(BOB, "github", "bob"),
];

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seeded-at */
const SEEDED_AT = DateTime.toEpochMillis(PUBLISHED);

/** @hime5 web.test.features.list-members.api.linked-accounts-server.seeded */
const seeded = Effect.promise(seedScenario).pipe(
  Effect.andThen(
    seedMembers({
      guildId: GUILD_A,
      members: MEMBERS,
      roleNames: {},
      updatedAt: SEEDED_AT,
    }),
  ),
  Effect.andThen(seedLinkedAccounts(LINKS)),
);

beforeAll(() => {
  network.enable();
  network.use(discordMembers);
  return Effect.runPromise(seeded.pipe(withDatabase));
});

afterAll(() => {
  network.disable();
});

it.effect("answers only current members who published accounts", () =>
  Effect.gen(function* published() {
    const page = yield* listLinkedAccounts({ serverId: GUILD_A, userIds: [ALICE, BOB, CAROL] });

    expect(page).toStrictEqual({
      ingest: "consented",
      people: [
        { userId: ALICE, accounts: [linkView("github", "alice"), linkView("steam", "alice_s")] },
      ],
    });
  }),
);
