import { Effect, Schema } from "effect";

import { MessageAttachment, MessageEmbed, MessagePoll } from "#/shared/discord";

import { typedEnvelope } from "./typed-envelope.server.ts";
import type { Opener, Sealer } from "./typed-envelope.server.ts";

/** @hime5 web.shared.crypto.message-envelope-server.nothing-yet */
const nothingYet = Effect.succeed<readonly never[]>([]);

/** @hime5 web.shared.crypto.message-envelope-server.stored-embeds */
const StoredEmbeds = Schema.Array(MessageEmbed).pipe(Schema.withDecodingDefaultKey(nothingYet));

/** @hime5 web.shared.crypto.message-envelope-server.stickers */
const Stickers = Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(nothingYet));

/** @hime5 web.shared.crypto.message-envelope-server.mention */
const Mention = Schema.Struct({ id: Schema.String, name: Schema.String });

/** @hime5 web.shared.crypto.message-envelope-server.mentions */
const Mentions = Schema.Array(Mention).pipe(Schema.withDecodingDefaultKey(nothingYet));

/** @hime5 web.shared.crypto.message-envelope-server.message-body-schema */
const MessageBodySchema = Schema.Struct({
  authorName: Schema.String,
  mentions: Mentions,
  replyTo: Schema.optional(Schema.String),
  content: Schema.String,
  attachments: Schema.Array(MessageAttachment),
  embeds: StoredEmbeds,
  stickers: Stickers,
  poll: Schema.optional(MessagePoll),
});

export type MessageBody = typeof MessageBodySchema.Type;

/** @hime5 web.shared.crypto.message-envelope-server.message-body-json */
const MessageBodyJson = Schema.fromJsonString(MessageBodySchema);

/** @hime5 web.shared.crypto.message-envelope-server.message-address */
export type MessageAddress = Readonly<{ guildId: string; channelId: string; messageId: string }>;

/** @hime5 web.shared.crypto.message-envelope-server.envelope */
const envelope = typedEnvelope<MessageBody, MessageAddress, Schema.SchemaError, Schema.SchemaError>(
  {
    encode: Schema.encodeEffect(MessageBodyJson),
    decode: Schema.decodeEffect(MessageBodyJson),
    contextOf: ({ guildId, channelId, messageId }) => `${guildId}/${channelId}/${messageId}`,
  },
);

export const sealMessage: Sealer<MessageBody, MessageAddress> = envelope.seal;

export const openMessage: Opener<MessageBody, MessageAddress> = envelope.open;
