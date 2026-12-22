import { discordEmojiSchema, emojiKeyOf } from "@repo/shared-util-discord";
import { Discord } from "dfx";
import { Array, Effect, Match, Option, pipe, Schema } from "effect";

import { decodeBody, withDiscord } from "./client.server.ts";
import type { DiscordRequestError } from "./client.server.ts";
import { NOT_FOUND } from "./discord.server.ts";

/** @hime5 web.shared.discord.reactions-server.users-per-page */
const USERS_PER_PAGE = 100;
/** @hime5 web.shared.discord.reactions-server.max-emojis */
const MAX_EMOJIS = 20;
/** @hime5 web.shared.discord.reactions-server.no-reactions */
const NO_REACTIONS = 0;

/** @hime5 web.shared.discord.reactions-server.count-details */
const CountDetails = Schema.Struct({ burst: Schema.Finite, normal: Schema.Finite });

/** @hime5 web.shared.discord.reactions-server.reaction */
const Reaction = Schema.Struct({ emoji: discordEmojiSchema(), count_details: CountDetails });

/** @hime5 web.shared.discord.reactions-server.poll-media */
const PollMedia = Schema.Struct({ text: Schema.optional(Schema.String) });

/** @hime5 web.shared.discord.reactions-server.poll-answer */
const PollAnswer = Schema.Struct({ answer_id: Schema.Int, poll_media: PollMedia });

/** @hime5 web.shared.discord.reactions-server.poll */
const Poll = Schema.Struct({ answers: Schema.Array(PollAnswer) });

/** @hime5 web.shared.discord.reactions-server.message-reactions */
const MessageReactions = Schema.Struct({
  author: Schema.Struct({ id: Schema.String }),
  reactions: Reaction.pipe(Schema.Array, Schema.optional),
  poll: Schema.optional(Poll),
});

/** @hime5 web.shared.discord.reactions-server.users */
const Users = Schema.Array(Schema.Struct({ id: Schema.String }));

/** @hime5 web.shared.discord.reactions-server.voters */
const Voters = Schema.Struct({ users: Users });

const decodeMessage = decodeBody(MessageReactions);
const decodeUsers = decodeBody(Users);
const decodeVoters = decodeBody(Voters);

/** @hime5 web.shared.discord.reactions-server.reacted-emoji */
export type ReactedEmoji = Readonly<{ emoji: string; burst: boolean; userIds: readonly string[] }>;

/** @hime5 web.shared.discord.reactions-server.answer-voters */
export type AnswerVoters = Readonly<{
  answerId: number;
  text: string | null;
  userIds: readonly string[];
}>;

/** @hime5 web.shared.discord.reactions-server.live-reactions */
export type LiveReactions = Readonly<{
  authorId: string;
  reactions: readonly ReactedEmoji[];
  votes: readonly AnswerVoters[];
}>;

/** @hime5 web.shared.discord.reactions-server.message-ref */
export type MessageRef = Readonly<{ channelId: string; messageId: string }>;

const reactionTypeOf = Match.type<boolean>().pipe(
  Match.when(true, () => Discord.ReactionTypes.BURST),
  Match.orElse(() => Discord.ReactionTypes.NORMAL),
);

const idsOf = (users: readonly Readonly<{ id: string }>[]): readonly string[] =>
  pipe(
    users,
    Array.map(({ id }) => id),
  );

const reactorsOf = (
  { channelId, messageId }: MessageRef,
  { emoji, burst }: Readonly<{ emoji: string; burst: boolean }>,
): Effect.Effect<ReactedEmoji, DiscordRequestError> =>
  withDiscord((rest) =>
    rest
      .listMessageReactionsByEmoji(channelId, messageId, encodeURIComponent(emoji), {
        type: reactionTypeOf(burst),
        limit: USERS_PER_PAGE,
      })
      .pipe(Effect.flatMap(decodeUsers)),
  ).pipe(Effect.map((users) => ({ emoji, burst, userIds: idsOf(users) })));

const votersOf = (
  { channelId, messageId }: MessageRef,
  { answerId, text }: Omit<AnswerVoters, "userIds">,
): Effect.Effect<AnswerVoters, DiscordRequestError> =>
  withDiscord((rest) =>
    rest
      .getAnswerVoters(channelId, messageId, String(answerId), { limit: USERS_PER_PAGE })
      .pipe(Effect.flatMap(decodeVoters)),
  ).pipe(Effect.map(({ users }) => ({ answerId, text, userIds: idsOf(users) })));

/** @hime5 web.shared.discord.reactions-server.reacted */
type Reacted = Readonly<{ emoji: string; burst: boolean }>;

const reactedOf = (found: typeof MessageReactions.Type): readonly Reacted[] =>
  pipe(
    Option.getOrElse(Option.fromUndefinedOr(found.reactions), () => []),
    Array.flatMap(({ emoji, count_details }) => {
      const key = emojiKeyOf(emoji);
      return [
        ...Option.toArray(
          Option.liftPredicate(
            { emoji: key, burst: false },
            () => count_details.normal > NO_REACTIONS,
          ),
        ),
        ...Option.toArray(
          Option.liftPredicate(
            { emoji: key, burst: true },
            () => count_details.burst > NO_REACTIONS,
          ),
        ),
      ];
    }),
    Array.take(MAX_EMOJIS),
  );

const answersOf = (found: typeof MessageReactions.Type): readonly Omit<AnswerVoters, "userIds">[] =>
  pipe(
    Option.fromUndefinedOr(found.poll),
    Option.map(({ answers }) =>
      pipe(
        answers,
        Array.map(({ answer_id, poll_media }) => ({
          answerId: answer_id,
          text: Option.getOrNull(Option.fromUndefinedOr(poll_media.text)),
        })),
      ),
    ),
    Option.getOrElse(() => []),
  );

export const liveReactionsOf = (
  ref: MessageRef,
): Effect.Effect<Option.Option<LiveReactions>, DiscordRequestError> =>
  withDiscord((rest) =>
    rest.getMessage(ref.channelId, ref.messageId).pipe(Effect.flatMap(decodeMessage)),
  ).pipe(
    Effect.flatMap((found) =>
      Effect.all(
        {
          reactions: Effect.forEach(reactedOf(found), (reacted) => reactorsOf(ref, reacted), {
            concurrency: 1,
          }),
          votes: Effect.forEach(answersOf(found), (answer) => votersOf(ref, answer), {
            concurrency: 1,
          }),
        },
        { concurrency: 1 },
      ).pipe(Effect.map((live) => Option.some({ authorId: found.author.id, ...live }))),
    ),
    Effect.catchIf(
      (error) => Option.contains(error.status, NOT_FOUND),
      () => Effect.succeedNone,
    ),
    Effect.withSpan("liveReactions", { attributes: { ...ref } }),
  );
