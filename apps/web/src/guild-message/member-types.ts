/** @hime5 web.shared.guild-message.api.member-types.stored-member */
export type StoredMember = Readonly<{
  userId: string;
  sealed: string;
  roles: readonly string[];
  bot: boolean;
  joinedAt: number | null;
  leftAt: number | null;
}>;

/** @hime5 web.shared.guild-message.api.member-types.member-write */
export type MemberWrite = Readonly<{
  members: readonly Omit<StoredMember, "leftAt">[];
  now: number;
  coverage: "complete" | "partial";
}>;

/** @hime5 web.shared.guild-message.api.member-types.member-lookup */
export type MemberLookup = Readonly<{ userIds: readonly string[] | null; includeLeft: boolean }>;
