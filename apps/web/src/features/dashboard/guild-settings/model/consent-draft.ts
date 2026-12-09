import { Array, Function, Option, pipe } from "effect";

import type { GuildSettings } from "#/shared/dashboard/index.server";
import { isNoticeCandidate } from "#/shared/guild-ingest";

/** @hime5 web.features.dashboard.guild-settings.model.consent-draft.data-first-arity */
const DATA_FIRST_ARITY = 2;
/** @hime5 web.features.dashboard.guild-settings.model.consent-draft.no-channel */
export const NO_CHANNEL = "";

/** @hime5 web.features.dashboard.guild-settings.model.consent-draft.consent-draft */
export type ConsentDraft =
  | Readonly<{ status: "untouched" }>
  | Readonly<{ status: "edited"; noticeChannelId: string }>;

export const UNTOUCHED: ConsentDraft = { status: "untouched" };

export const readableChannels = (settings: GuildSettings): GuildSettings["channels"] =>
  pipe(
    settings.channels,
    Array.filter(({ ingest }) => ingest !== "unreadable"),
  );

export const noticeChannels = (settings: GuildSettings): GuildSettings["channels"] =>
  pipe(settings.channels, Array.filter(isNoticeCandidate));

const noticeChannelOfDataFirst = (settings: GuildSettings, draft: ConsentDraft): string => {
  if (draft.status === "edited") {
    return draft.noticeChannelId;
  }
  return Array.head(noticeChannels(settings)).pipe(
    Option.map(({ id }) => id),
    Option.getOrElse(() => NO_CHANNEL),
  );
};

export const noticeChannelOf: {
  (draft: ConsentDraft): (settings: GuildSettings) => string;
  (settings: GuildSettings, draft: ConsentDraft): string;
} = Function.dual(DATA_FIRST_ARITY, noticeChannelOfDataFirst);
