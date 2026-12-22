import { Schema } from "effect";

import { Author } from "./message.ts";

/** @hime5 util-discord.member.member */
export const Member = Schema.Struct({
  user: Author,
  nick: Schema.String.pipe(Schema.NullOr, Schema.optional),
  roles: Schema.Array(Schema.String),
  joined_at: Schema.DateTimeUtcFromString.pipe(Schema.NullOr, Schema.optional),
});

export const discordMemberSchema = (): typeof Member => Member;
