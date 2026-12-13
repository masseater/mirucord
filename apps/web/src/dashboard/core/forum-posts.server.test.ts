import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, pipe, Option, Layer } from "effect";
import { http, HttpResponse } from "msw";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import { createGuildKey } from "#/crypto/index.server";
import { atomic, channel, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";
import { guildStore } from "#/guild-message/index.server";

import { forumPosts } from "./forum-posts.server.ts";

const putMessages = ({
  guildId,
  messages,
}: Readonly<{ guildId: string; messages: readonly IndexedMessage[] }>): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).write(messages, "overwrite"));

/** @hime5 web.test.shared.dashboard.forum-posts-server.owner */
const OWNER = "901";

/** @hime5 web.test.shared.dashboard.forum-posts-server.seeded */
const SEEDED = DateTime.makeUnsafe("2026-10-01T00:00:00Z");

/** @hime5 web.test.shared.dashboard.forum-posts-server.seeded-at */
const GUILD_MESSAGES_SEEDED_AT = DateTime.toEpochMillis(SEEDED);

const storedMessage = (
  row: Pick<StoredRow, "id" | "channelId"> & Partial<StoredRow>,
): IndexedMessage => ({
  row: {
    authorId: OWNER,
    sealed: "sealed",
    createdAt: GUILD_MESSAGES_SEEDED_AT,
    editedAt: Option.getOrNull(Option.none<number>()),
    describedWith: Option.getOrNull(Option.none<string>()),
    ...row,
  },
  tokens: [],
  phrases: { status: "pending" },
});

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.shared.dashboard.forum-posts-server.stranger */
const STRANGER = "902";
/** @hime5 web.test.shared.dashboard.forum-posts-server.guild */
const GUILD = "600";
/** @hime5 web.test.shared.dashboard.forum-posts-server.forum */
const FORUM = "601";
/** @hime5 web.test.shared.dashboard.forum-posts-server.quiet-post */
const QUIET_POST = "602";
/** @hime5 web.test.shared.dashboard.forum-posts-server.lively-post */
const LIVELY_POST = "603";
/** @hime5 web.test.shared.dashboard.forum-posts-server.text */
const TEXT = "604";
/** @hime5 web.test.shared.dashboard.forum-posts-server.text-thread */
const TEXT_THREAD = "605";
/** @hime5 web.test.shared.dashboard.forum-posts-server.discord */
const DISCORD = "https://discord.com/api/v10";
/** @hime5 web.test.shared.dashboard.forum-posts-server.s-e-e-d-e-d-a-t */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));

/** @hime5 web.test.shared.dashboard.forum-posts-server.lively-messages */
const LIVELY_MESSAGES = pipe(
  ["701", "702"],
  Array.map((id) => storedMessage({ id, channelId: LIVELY_POST })),
);

/** @hime5 web.test.shared.dashboard.forum-posts-server.network */
const network = setupNetwork();

const channelRow = (id: string, type: ChannelType): typeof channel.$inferInsert => ({
  id,
  guildId: GUILD,
  name: `channel ${id}`,
  type,
  permissionOverwrites: [],
});

const postRow = (id: string, parentId: string): typeof channel.$inferInsert => ({
  ...channelRow(id, ChannelType.PublicThread),
  parentId,
});

/** @hime5 web.test.shared.dashboard.forum-posts-server.seed */
const seed = createGuildKey.pipe(
  Effect.flatMap((wrappedKey) =>
    atomic((db) => [
      db
        .insert(guild)
        .values({ id: GUILD, name: "guild", ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
      db.insert(ingestConsent).values({
        guildId: GUILD,
        grantedBy: OWNER,
        grantedAt: SEEDED_AT,
        noticeChannelId: TEXT,
      }),
      db.insert(channel).values([
        channelRow(FORUM, ChannelType.GuildForum),
        channelRow(TEXT, ChannelType.GuildText),
        postRow(QUIET_POST, FORUM),
        {
          ...postRow(LIVELY_POST, FORUM),
          newestMessageId: "702",
          backfill: "done",
        },
        postRow(TEXT_THREAD, TEXT),
      ]),
    ]),
  ),
  Effect.andThen(putMessages({ guildId: GUILD, messages: LIVELY_MESSAGES })),
);

beforeAll(() => {
  network.enable();
  network.use(
    http.get(`${DISCORD}/guilds/:guildId/members/:userId`, () => HttpResponse.json({ roles: [] })),
  );
  return Effect.runPromise(seed.pipe(withDatabase));
});

afterAll(() => {
  network.disable();
});

it.effect("lists the posts stored under a forum, newest first, with their messages", () =>
  Effect.gen(function* listed() {
    const posts = yield* forumPosts({ guildId: GUILD, userId: OWNER, channelId: FORUM });

    expect(posts).toStrictEqual({
      status: "ready",
      posts: [
        { id: LIVELY_POST, name: `channel ${LIVELY_POST}`, ingest: "done", messages: 2 },
        { id: QUIET_POST, name: `channel ${QUIET_POST}`, ingest: "waiting", messages: 0 },
      ],
    });
  }).pipe(withDatabase),
);

it.effect("refuses the posts to someone who does not manage the server", () =>
  Effect.gen(function* refused() {
    const posts = yield* forumPosts({ guildId: GUILD, userId: STRANGER, channelId: FORUM });

    expect(posts).toStrictEqual({ status: "forbidden" });
  }).pipe(withDatabase),
);
