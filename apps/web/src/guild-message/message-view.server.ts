import { Array, DateTime, Effect, Option, pipe, Record, String } from "effect";

import { openGuildKey, openMessage } from "#/crypto/index.server";
import type { MessageBody } from "#/crypto/index.server";

import { guildStore } from "./store-stub.server.ts";
import type { SealedMessage } from "./store-types.ts";

/** @hime5 web.shared.guild-message.api.message-view-server.message-scope */
export type MessageScope = Readonly<{
  guild: Readonly<{ guildId: string; wrappedKey: string; consent: string }>;
  visible: readonly string[];
}>;

/** @hime5 web.shared.guild-message.api.message-view-server.mention-view */
export type MentionView = Readonly<{ id: string; name: string | null }>;

/** @hime5 web.shared.guild-message.api.message-view-server.message-view */
export type MessageView = Readonly<{
  id: string;
  channelId: string;
  author: string;
  authorId: string;
  mentions: readonly MentionView[];
  replyTo: string | null;
  content: string;
  attachments: MessageBody["attachments"];
  embeds: MessageBody["embeds"];
  stickers: MessageBody["stickers"];
  poll: MessageBody["poll"];
  createdAt: string;
  edited: boolean;
  url: string;
}>;

const holdsMessage = (scope: MessageScope, { channelId }: SealedMessage): boolean =>
  scope.guild.consent === "consented" && scope.visible.includes(channelId);

/** @hime5 web.shared.guild-message.api.message-view-server.mention-open */
const MENTION_OPEN = "<@";
/** @hime5 web.shared.guild-message.api.message-view-server.mention-close */
const MENTION_CLOSE = ">";
/** @hime5 web.shared.guild-message.api.message-view-server.nick-prefix */
const NICK_PREFIX = "!";
/** @hime5 web.shared.guild-message.api.message-view-server.skip-head */
const SKIP_HEAD = 1;
/** @hime5 web.shared.guild-message.api.message-view-server.start */
const START = 0;

const isAsciiDigit = (char: string): boolean => char >= "0" && char <= "9";

const isDigits = (text: string): boolean =>
  String.isNonEmpty(text) && Array.every(String.split("")(text), isAsciiDigit);

const stripNickPrefix = (segment: string): string => {
  if (String.startsWith(NICK_PREFIX)(segment)) {
    return String.slice(NICK_PREFIX.length)(segment);
  }
  return segment;
};

const mentionIdIn = (segment: string): Option.Option<string> => {
  const body = stripNickPrefix(segment);
  return pipe(
    body,
    String.indexOf(MENTION_CLOSE),
    Option.map((end) => String.slice(START, end)(body)),
    Option.filter(isDigits),
  );
};

const mentionsOf = ({ content, mentions }: MessageBody): readonly MentionView[] => {
  const names = new Map(
    pipe(
      mentions,
      Array.map(({ id, name }) => [id, name] as const),
    ),
  );
  const written = pipe(
    content,
    String.split(MENTION_OPEN),
    Array.drop(SKIP_HEAD),
    Array.map(mentionIdIn),
    Array.getSomes,
  );
  const ids = Array.dedupe([...written, ...names.keys()]);
  return pipe(
    ids,
    Array.map((id) => ({ id, name: Option.getOrNull(Option.fromUndefinedOr(names.get(id))) })),
  );
};

/** @hime5 web.shared.guild-message.api.message-view-server.opened */
type Opened = Readonly<{ row: SealedMessage; body: MessageBody; authorId: string }>;

const viewOf = (guildId: string, { row, body, authorId }: Opened): MessageView => ({
  id: row.id,
  channelId: row.channelId,
  author: body.authorName,
  authorId,
  mentions: mentionsOf(body),
  replyTo: Option.getOrNull(Option.fromUndefinedOr(body.replyTo)),
  content: body.content,
  attachments: body.attachments,
  embeds: body.embeds,
  stickers: body.stickers,
  poll: body.poll,
  createdAt: DateTime.formatIso(DateTime.makeUnsafe(row.createdAt)),
  edited: Option.isSome(Option.fromNullOr(row.editedAt)),
  url: `https://discord.com/channels/${guildId}/${row.channelId}/${row.id}`,
});

const authorsOf = (
  guildId: string,
  rows: readonly SealedMessage[],
): Effect.Effect<Record.ReadonlyRecord<string, string>> =>
  Effect.promise(() =>
    guildStore(guildId).authors(
      pipe(
        rows,
        Array.map(({ id }) => id),
      ),
    ),
  ).pipe(
    Effect.map((authored) =>
      Record.fromEntries(
        pipe(
          authored,
          Array.map(({ id, authorId }) => [id, authorId] as const),
        ),
      ),
    ),
  );

const attributed = (
  row: SealedMessage,
  authors: Record.ReadonlyRecord<string, string>,
): readonly Readonly<{ row: SealedMessage; authorId: string }>[] =>
  pipe(
    Record.get(authors, row.id),
    Option.map((authorId) => ({ row, authorId })),
    Option.toArray,
  );

export const openStored = ({
  scope,
  stored,
}: Readonly<{
  scope: MessageScope;
  stored: readonly SealedMessage[];
}>): Effect.Effect<readonly MessageView[]> => {
  const { guildId, wrappedKey } = scope.guild;
  const held = pipe(
    stored,
    Array.filter((row) => holdsMessage(scope, row)),
  );
  if (Array.isReadonlyArrayEmpty(held)) {
    return Effect.succeed([]);
  }
  return Effect.all(
    {
      key: openGuildKey(wrappedKey),
      authors: authorsOf(guildId, held),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap(({ key, authors }) =>
      Effect.forEach(
        pipe(
          held,
          Array.flatMap((row) => attributed(row, authors)),
        ),
        ({ row, authorId }) =>
          openMessage(row.sealed, key, {
            guildId,
            channelId: row.channelId,
            messageId: row.id,
          }).pipe(Effect.map((body) => viewOf(guildId, { row, body, authorId }))),
        { concurrency: 1 },
      ),
    ),
  );
};
