import { Option, Schema } from "effect";

/** @hime5 util-discord.emoji.no-name */
const NO_NAME = "";

/** @hime5 util-discord.emoji.emoji */
export const Emoji = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  name: Schema.NullOr(Schema.String),
});

export const discordEmojiSchema = (): typeof Emoji => Emoji;

export type EmojiData = typeof Emoji.Type;

export const emojiKeyOf = ({ id, name }: EmojiData): string => {
  const label = Option.getOrElse(Option.fromNullOr(name), () => NO_NAME);
  return Option.match(Option.fromNullOr(id), {
    onNone: () => label,
    onSome: (emojiId) => `${label}:${emojiId}`,
  });
};
