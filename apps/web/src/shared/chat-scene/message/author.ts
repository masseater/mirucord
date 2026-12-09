import type { Member } from "#/shared/chat-scene/common/members";

/** @hime5 web.shared.chat-scene.message.author.author */
export type Author = Readonly<{ kind: "bot" }> | Readonly<{ kind: "member"; member: Member }>;

export const BOT: Author = { kind: "bot" };

export const memberAuthor = (member: Member): Author => ({ kind: "member", member });
