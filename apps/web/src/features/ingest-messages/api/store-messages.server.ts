import { Discord } from "dfx";
import { Array, Boolean, DateTime, Effect, Equal, Option, pipe, String } from "effect";

import {
  DESCRIBE_MODEL,
  describeImage,
  isDescribable,
} from "#/features/ingest-messages/api/describe-image.server";
import type { ImageSource } from "#/features/ingest-messages/api/describe-image.server";
import {
  attachmentsOf,
  bodyOf,
  hasRichBody,
} from "#/features/ingest-messages/api/message-body.server";
import type {
  DiscordAttachment,
  MessageAuthor,
} from "#/features/ingest-messages/api/message-body.server";
import { sealMessage } from "#/shared/crypto/index.server";
import type { MessageBody } from "#/shared/crypto/index.server";
import type { DiscordMessage } from "#/shared/discord/index.server";
import type { IngestJob } from "#/shared/guild-ingest";
import { findStored } from "#/shared/guild-ingest/message-rows.server";
import type { StoredMessage } from "#/shared/guild-ingest/message-rows.server";
import {
  guildStore,
  indexTokens,
  phraseHashes,
  searchableTexts,
} from "#/shared/guild-message/index.server";
import type {
  IndexedMessage,
  PhraseSource,
  PhraseState,
} from "#/shared/guild-message/index.server";

/** @hime5 web.features.ingest-messages.api.store-messages-server.stored-types */
const STORED_TYPES: ReadonlySet<number> = new Set([
  Discord.MessageType.DEFAULT,
  Discord.MessageType.REPLY,
]);
/** @hime5 web.features.ingest-messages.api.store-messages-server.described-images-per-message */
const DESCRIBED_IMAGES_PER_MESSAGE = 4;
/** @hime5 web.features.ingest-messages.api.store-messages-server.with-rich-body */
const WITH_RICH_BODY = `${DESCRIBE_MODEL}+rich`;

/** @hime5 web.features.ingest-messages.api.store-messages-server.store-target */
export type StoreTarget = Readonly<{
  key: CryptoKey;
  searchKey: CryptoKey;
  commonKey: CryptoKey;
  job: IngestJob;
}>;

const editedAtOf = ({ edited_timestamp }: DiscordMessage): Option.Option<DateTime.Utc> =>
  Option.fromNullOr(edited_timestamp);

const isChanged = (previous: Option.Option<StoredMessage>, incoming: DiscordMessage): boolean =>
  Option.match(previous, {
    onNone: () => true,
    onSome: ({ editedAt, describedWith }) =>
      !Equal.equals(editedAt, Option.map(editedAtOf(incoming), DateTime.toEpochMillis)) ||
      Option.isNone(describedWith) ||
      (hasRichBody(incoming) && !Option.contains(describedWith, WITH_RICH_BODY)),
  });

const isAutomated = ({ author, webhook_id }: DiscordMessage): boolean =>
  author.bot === true || Option.isSome(Option.fromUndefinedOr(webhook_id));

const phrasesOf = (
  { searchKey, commonKey }: StoreTarget,
  incoming: DiscordMessage,
  body: PhraseSource,
): Effect.Effect<PhraseState> =>
  Effect.map(
    Boolean.match(isAutomated(incoming), {
      onTrue: () => Effect.succeed([]),
      onFalse: () => phraseHashes({ searchKey, commonKey, source: body }),
    }),
    (hashes) => ({ status: "extracted", hashes }),
  );

type DiscordUser = DiscordMessage["author"];

const nameOf = (user: DiscordUser): string =>
  Option.getOrElse(Option.fromNullishOr(user.global_name), () => user.username);

const mentionsOf = ({ mentions }: DiscordMessage): MessageBody["mentions"] =>
  pipe(
    mentions,
    Array.map((user) => ({ id: user.id, name: nameOf(user) })),
  );

const replyToOf = ({ type, message_reference }: DiscordMessage): string | undefined =>
  Option.fromUndefinedOr(message_reference).pipe(
    Option.filter(() => type === Discord.MessageType.REPLY),
    Option.flatMap(({ message_id }) => Option.fromUndefinedOr(message_id)),
    Option.getOrUndefined,
  );

const authorOf = (incoming: DiscordMessage): MessageAuthor => ({
  authorName: nameOf(incoming.author),
  mentions: mentionsOf(incoming),
  replyTo: replyToOf(incoming),
});

type StoredAttachment = MessageBody["attachments"][number];

/** @hime5 web.features.ingest-messages.api.store-messages-server.described-attachment */
type DescribedAttachment = Readonly<{
  status: "described" | "undescribed" | "failed";
  attachment: StoredAttachment;
}>;

/** @hime5 web.features.ingest-messages.api.store-messages-server.described-message */
type DescribedMessage = Readonly<{
  incoming: DiscordMessage;
  attachments: readonly StoredAttachment[];
  describedWith: string | null;
}>;

const imageSourceOf = ({
  content_type,
  url,
  size,
}: DiscordAttachment): Option.Option<ImageSource> =>
  Option.fromUndefinedOr(content_type).pipe(
    Option.filter(String.startsWith("image/")),
    Option.map((contentType) => ({ url, contentType, size })),
  );

const describeAttachment = (
  attachment: DiscordAttachment,
  index: number,
): Effect.Effect<DescribedAttachment> => {
  const plain = { filename: attachment.filename, url: attachment.url };
  return Option.match(
    imageSourceOf(attachment).pipe(
      Option.filter((source) => isDescribable(source) && index < DESCRIBED_IMAGES_PER_MESSAGE),
    ),
    {
      onNone: () => Effect.succeed({ status: "undescribed", attachment: plain }),
      onSome: (source) =>
        describeImage(source).pipe(
          Effect.map(
            Option.match({
              onNone: (): DescribedAttachment => ({ status: "failed", attachment: plain }),
              onSome: (description): DescribedAttachment => ({
                status: "described",
                attachment: { ...plain, description },
              }),
            }),
          ),
        ),
    },
  );
};

const describedModelOf = (incoming: DiscordMessage): string =>
  Boolean.match(hasRichBody(incoming), {
    onTrue: () => WITH_RICH_BODY,
    onFalse: () => DESCRIBE_MODEL,
  });

const describeMessage = (incoming: DiscordMessage): Effect.Effect<DescribedMessage> =>
  Effect.forEach(
    attachmentsOf(incoming),
    (attachment, index) => describeAttachment(attachment, index),
    {
      concurrency: 1,
    },
  ).pipe(
    Effect.map((results) => ({
      incoming,
      attachments: pipe(
        results,
        Array.map(({ attachment }) => attachment),
      ),
      describedWith: Boolean.match(
        pipe(
          results,
          Array.some(({ status }) => status === "failed"),
        ),
        {
          onTrue: () => Option.getOrNull(Option.none<string>()),
          onFalse: () => describedModelOf(incoming),
        },
      ),
    })),
  );

const describeAll = (
  stale: readonly DiscordMessage[],
): Effect.Effect<readonly DescribedMessage[]> =>
  Effect.forEach(stale, (incoming) => describeMessage(incoming), { concurrency: 1 });

const toIndexed = (
  target: StoreTarget,
  { incoming, attachments, describedWith }: DescribedMessage,
): Effect.Effect<IndexedMessage> => {
  const { key, searchKey, job } = target;
  const body = { ...authorOf(incoming), ...bodyOf({ incoming, attachments }) };
  return Effect.all(
    {
      sealed: sealMessage(body, key, { ...job, messageId: incoming.id }),
      tokens: indexTokens({ key: searchKey, texts: searchableTexts(body) }),
      phrases: phrasesOf(target, incoming, body),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.map(({ sealed, tokens, phrases }) => ({
      row: {
        id: incoming.id,
        channelId: job.channelId,
        authorId: incoming.author.id,
        sealed,
        describedWith,
        createdAt: DateTime.toEpochMillis(incoming.timestamp),
        editedAt: Option.getOrNull(Option.map(editedAtOf(incoming), DateTime.toEpochMillis)),
      },
      tokens,
      phrases,
    })),
  );
};

const writeMessages = (
  target: StoreTarget,
  changed: readonly DescribedMessage[],
): Effect.Effect<void> =>
  Effect.forEach(changed, (described) => toIndexed(target, described), { concurrency: 1 }).pipe(
    Effect.flatMap((messages) =>
      Array.match(messages, {
        onEmpty: () => Effect.void,
        onNonEmpty: (batch) =>
          Effect.promise(() => guildStore(target.job.guildId).write(batch, "overwrite")),
      }),
    ),
  );

export const storeMessages = ({
  page,
  ...target
}: StoreTarget & Readonly<{ page: readonly DiscordMessage[] }>): Effect.Effect<void> => {
  const kept = pipe(
    page,
    Array.filter(({ type }) => STORED_TYPES.has(type)),
  );
  return findStored({
    guildId: target.job.guildId,
    ids: pipe(
      kept,
      Array.map(({ id }) => id),
    ),
  }).pipe(
    Effect.flatMap((stored) => {
      const byId = new Map(
        pipe(
          stored,
          Array.map((row) => [row.id, row]),
        ),
      );
      return describeAll(
        pipe(
          kept,
          Array.filter((incoming) =>
            isChanged(Option.fromUndefinedOr(byId.get(incoming.id)), incoming),
          ),
        ),
      );
    }),
    Effect.flatMap((stale) => writeMessages(target, stale)),
  );
};
