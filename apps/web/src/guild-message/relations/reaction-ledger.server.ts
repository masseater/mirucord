import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { and, eq, inArray } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Match, Option, Order, pipe } from "effect";

import { deleteIn, firstFound, inChunksOf } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase, InGuild } from "#/guild-message/guild-database.server.ts";

import type { ReactionLookup, ReactionPage, StoredReaction, StoredVote } from "./reaction-types.ts";
import { pollVote, reaction } from "./reaction.schema.ts";
import { unlessErased } from "./unless-erased.ts";

type ReactionChange = Extract<
  Parameters<typeof isGuildJob>[0],
  { readonly kind: "reactions" }
>["changes"][number];

/** @hime5 web.shared.guild-message.api.reaction-ledger-server.reaction-ledger */
export type ReactionLedger = Readonly<{
  change: (changes: readonly ReactionChange[], erased: readonly string[]) => InGuild<void>;
  read: (
    lookup: ReactionLookup,
    erased: readonly string[],
  ) => Effect.Effect<ReactionPage, never, GuildDatabase>;
  forget: (userId: string) => InGuild<void>;
  forgetMessages: (messageIds: readonly string[]) => InGuild<void>;
  forgetChannel: (channelId: string) => InGuild<void>;
}>;

type Change<Kind extends ReactionChange["kind"]> = Extract<
  ReactionChange,
  Readonly<{ kind: Kind }>
>;

const addOf = (change: Change<"add">): InGuild<void> => {
  const { kind: _kind, at, ...row } = change;
  return guildQuery((db) =>
    db
      .insert(reaction)
      .values({ ...row, reactedAt: at })
      .onConflictDoNothing(),
  );
};

const removeOf = ({ messageId, userId, emoji, burst }: Change<"remove">): InGuild<void> => {
  const matching = and(
    eq(reaction.messageId, messageId),
    eq(reaction.userId, userId),
    eq(reaction.emoji, emoji),
    eq(reaction.burst, burst),
  );
  return guildQuery((db) => db.delete(reaction).where(matching));
};

const clearOf = (change: Change<"clear">): InGuild<void> => {
  const emoji = Option.map(Option.fromNullOr(change.emoji), (key) => eq(reaction.emoji, key));
  return guildQuery((db) =>
    db
      .delete(reaction)
      .where(and(eq(reaction.messageId, change.messageId), ...Option.toArray(emoji))),
  );
};

const voteOf = ({ messageId, channelId, userId, answerId, at }: Change<"vote">): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(pollVote)
      .values({ messageId, channelId, userId, answerId, votedAt: at })
      .onConflictDoNothing(),
  );

const unvoteOf = ({ messageId, userId, answerId }: Change<"unvote">): InGuild<void> => {
  const matching = and(
    eq(pollVote.messageId, messageId),
    eq(pollVote.userId, userId),
    eq(pollVote.answerId, answerId),
  );
  return guildQuery((db) => db.delete(pollVote).where(matching));
};

const changeOf: (change: ReactionChange) => InGuild<void> = Match.type<ReactionChange>().pipe(
  Match.discriminatorsExhaustive("kind")({
    add: addOf,
    remove: removeOf,
    clear: clearOf,
    vote: voteOf,
    unvote: unvoteOf,
  }),
);

const reactionsWhere = (
  ...where: readonly SQL[]
): Effect.Effect<readonly StoredReaction[], never, GuildDatabase> =>
  guildQuery((db) =>
    db
      .select()
      .from(reaction)
      .where(and(...where)),
  );

const votesWhere = (
  ...where: readonly SQL[]
): Effect.Effect<readonly StoredVote[], never, GuildDatabase> =>
  guildQuery((db) =>
    db
      .select()
      .from(pollVote)
      .where(and(...where)),
  );

const reactionRowsOf = (
  lookup: ReactionLookup,
): Effect.Effect<readonly StoredReaction[], never, GuildDatabase> => {
  const select = reactionsWhere;
  const byMessage = Option.map(Option.fromNullOr(lookup.messageId), (id) =>
    select(eq(reaction.messageId, id)),
  );
  return firstFound({
    options: [
      byMessage,
      inChunksOf({
        values: lookup.userIds,
        query: (chunk) => select(inArray(reaction.userId, [...chunk])),
      }),
      inChunksOf({
        values: lookup.authorIds,
        query: (chunk) => select(inArray(reaction.messageAuthorId, [...chunk])),
      }),
    ],
    fallback: () => select(),
  });
};

const voteRowsOf = (
  lookup: ReactionLookup,
): Effect.Effect<readonly StoredVote[], never, GuildDatabase> => {
  const select = votesWhere;
  const byMessage = Option.map(Option.fromNullOr(lookup.messageId), (id) =>
    select(eq(pollVote.messageId, id)),
  );
  return firstFound({
    options: [
      byMessage,
      inChunksOf({
        values: lookup.userIds,
        query: (chunk) => select(inArray(pollVote.userId, [...chunk])),
      }),
    ],
    fallback: () => select(),
  });
};

/** @hime5 web.shared.guild-message.api.reaction-ledger-server.filtered */
type Filtered = Readonly<{ channelId: string; userId: string; at: number }>;

const keeps =
  (lookup: ReactionLookup, erased: readonly string[]) =>
  ({ channelId, userId, at }: Filtered): boolean => {
    const visible = lookup.channelIds.includes(channelId);
    const person = Option.match(Option.fromNullOr(lookup.userIds), {
      onNone: () => true,
      onSome: (ids) => ids.includes(userId),
    });
    const after = Option.match(Option.fromNullOr(lookup.since), {
      onNone: () => true,
      onSome: (since) => at >= since,
    });
    const before = Option.match(Option.fromNullOr(lookup.until), {
      onNone: () => true,
      onSome: (until) => at <= until,
    });
    return visible && person && after && before && !erased.includes(userId);
  };

const newestFirst = <Row>(timeOf: (row: Row) => number): Order.Order<Row> =>
  Order.flip(Order.mapInput(Order.Number, timeOf));

const pageOf = (
  lookup: ReactionLookup,
  erased: readonly string[],
  [reactionRows, voteRows]: readonly [readonly StoredReaction[], readonly StoredVote[]],
): ReactionPage => {
  const kept = keeps(lookup, erased);
  const byAuthor = (row: StoredReaction): boolean =>
    Option.match(Option.fromNullOr(lookup.authorIds), {
      onNone: () => true,
      onSome: (ids) => ids.includes(row.messageAuthorId ?? ""),
    });
  const reactions = pipe(
    reactionRows,
    Array.filter((row) => kept({ ...row, at: row.reactedAt }) && byAuthor(row)),
  );
  const votes = pipe(
    voteRows,
    Array.filter((row) => kept({ ...row, at: row.votedAt })),
  );
  const page = <Row>(rows: readonly Row[]): readonly Row[] =>
    rows.slice(lookup.offset, lookup.offset + lookup.limit);
  return {
    reactionTotal: reactions.length,
    reactions: page(
      Array.sort(
        reactions,
        newestFirst(({ reactedAt }: StoredReaction) => reactedAt),
      ),
    ),
    voteTotal: votes.length,
    votes: page(
      Array.sort(
        votes,
        newestFirst(({ votedAt }: StoredVote) => votedAt),
      ),
    ),
  };
};

export const reactionLedger: ReactionLedger = {
  change: unlessErased(changeOf),
  read: (lookup, erased) =>
    Effect.all([reactionRowsOf(lookup), voteRowsOf(lookup)], { concurrency: 1 }).pipe(
      Effect.map((rows) => pageOf(lookup, erased, rows)),
    ),
  forget: (userId) =>
    Effect.all(
      [
        guildQuery((db) => db.delete(reaction).where(eq(reaction.userId, userId))),
        guildQuery((db) => db.delete(pollVote).where(eq(pollVote.userId, userId))),
        guildQuery((db) =>
          db
            .update(reaction)
            .set({ messageAuthorId: Option.getOrNull(Option.none<string>()) })
            .where(eq(reaction.messageAuthorId, userId)),
        ),
      ],
      { concurrency: 1, discard: true },
    ),
  forgetMessages: (messageIds) =>
    deleteIn({ table: reaction, column: reaction.messageId, values: messageIds }).pipe(
      Effect.andThen(deleteIn({ table: pollVote, column: pollVote.messageId, values: messageIds })),
    ),
  forgetChannel: (channelId) =>
    Effect.all(
      [
        guildQuery((db) => db.delete(reaction).where(eq(reaction.channelId, channelId))),
        guildQuery((db) => db.delete(pollVote).where(eq(pollVote.channelId, channelId))),
      ],
      { concurrency: 1, discard: true },
    ),
};

export type { ReactionLookup, ReactionPage } from "./reaction-types.ts";
