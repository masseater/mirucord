import type { PRECISIONS } from "#/shared/guild-message/model/voice-session.schema";

export type VoicePrecision = (typeof PRECISIONS)[number];

/** @hime5 web.shared.guild-message.api.voice-types.voice-moment */
export type VoiceMoment = Readonly<{ at: number; precision: VoicePrecision }>;

/** @hime5 web.shared.guild-message.api.voice-types.stored-voice-session */
export type StoredVoiceSession = Readonly<{
  userId: string;
  channelId: string;
  joined: VoiceMoment;
  left: VoiceMoment | null;
}>;

/** @hime5 web.shared.guild-message.api.voice-types.voice-change-write */
export type VoiceChangeWrite = Readonly<{ userId: string; channelId: string | null; at: number }>;

/** @hime5 web.shared.guild-message.api.voice-types.voice-snapshot-write */
export type VoiceSnapshotWrite = Readonly<{
  at: number;
  present: readonly Readonly<{ userId: string; channelId: string }>[];
}>;

/** @hime5 web.shared.guild-message.api.voice-types.voice-lookup */
export type VoiceLookup = Readonly<{
  channelIds: readonly string[];
  userIds: readonly string[] | null;
  since: number | null;
  until: number | null;
  limit: number;
  offset: number;
}>;

/** @hime5 web.shared.guild-message.api.voice-types.voice-page */
export type VoicePage = Readonly<{ total: number; sessions: readonly StoredVoiceSession[] }>;
