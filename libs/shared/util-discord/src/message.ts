import { Effect, Schema } from "effect";

/** @hime5 util-discord.message.no-content */
const NO_CONTENT = "";

/** @hime5 util-discord.message.message-text */
const MessageText = Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed(NO_CONTENT)));

/** @hime5 util-discord.message.attachment */
const Attachment = Schema.Struct({
  filename: Schema.String,
  url: Schema.String,
  size: Schema.Finite,
  content_type: Schema.optional(Schema.String),
});

/** @hime5 util-discord.message.embed-field */
const EmbedField = Schema.Struct({ name: Schema.String, value: Schema.String });

/** @hime5 util-discord.message.embed */
const Embed = Schema.Struct({
  title: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  url: Schema.optional(Schema.String),
  fields: EmbedField.pipe(Schema.Array, Schema.optional),
});

/** @hime5 util-discord.message.no-embeds */
const noEmbeds = Effect.succeed<readonly never[]>([]);

/** @hime5 util-discord.message.embeds */
const Embeds = Schema.Array(Embed).pipe(Schema.withDecodingDefaultKey(noEmbeds));

/** @hime5 util-discord.message.sticker-item */
const StickerItem = Schema.Struct({ name: Schema.String });

/** @hime5 util-discord.message.sticker-items */
const StickerItems = StickerItem.pipe(Schema.Array, Schema.optional);

/** @hime5 util-discord.message.poll-media */
const PollMedia = Schema.Struct({ text: Schema.optional(Schema.String) });

/** @hime5 util-discord.message.poll */
const Poll = Schema.Struct({
  question: PollMedia,
  answers: Schema.Array(Schema.Struct({ poll_media: PollMedia })),
});

/** @hime5 util-discord.message.author */
export const Author = Schema.Struct({
  id: Schema.String,
  username: Schema.String,
  global_name: Schema.String.pipe(Schema.NullOr, Schema.optional),
  bot: Schema.optional(Schema.Boolean),
});

/** @hime5 util-discord.message.no-mentions */
const noMentions = Effect.succeed<readonly never[]>([]);

/** @hime5 util-discord.message.mentions */
const Mentions = Schema.Array(Author).pipe(Schema.withDecodingDefaultKey(noMentions));

/** @hime5 util-discord.message.message-reference */
const MessageReference = Schema.Struct({
  type: Schema.optional(Schema.Finite),
  message_id: Schema.optional(Schema.String),
  channel_id: Schema.optional(Schema.String),
});

/** @hime5 util-discord.message.message-snapshot */
const MessageSnapshot = Schema.Struct({
  message: Schema.Struct({
    content: MessageText,
    attachments: Schema.Array(Attachment),
    embeds: Embeds,
    sticker_items: StickerItems,
  }),
});

/** @hime5 util-discord.message.message */
export const Message = Schema.Struct({
  id: Schema.String,
  type: Schema.Finite,
  content: MessageText,
  timestamp: Schema.DateTimeUtcFromString,
  edited_timestamp: Schema.NullOr(Schema.DateTimeUtcFromString),
  author: Author,
  mentions: Mentions,
  message_reference: Schema.optional(MessageReference),
  webhook_id: Schema.optional(Schema.String),
  attachments: Schema.Array(Attachment),
  message_snapshots: MessageSnapshot.pipe(Schema.Array, Schema.optional),
  embeds: Embeds,
  sticker_items: StickerItems,
  poll: Schema.optional(Poll),
});

export const discordMessageSchema = (): typeof Message => Message;
