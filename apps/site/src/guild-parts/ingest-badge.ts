import { Badge, tones } from "@r_masseater/plover/ui";

import type { ChannelIngest, GuildIngest } from "#/contract/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";

/** @hime5 site.guild-parts.ingest-badge.tone */
const TONE = {
  unreadable: tones().muted,
  awaiting: tones().muted,
  withdrawing: tones().destructive,
  paused: tones().destructive,
  cleared: tones().muted,
  waiting: tones().warning,
  backfilling: "sky",
  done: tones().success,
} as const;

/** @stability experimental */
export const IngestBadge = <Msg>(
  html: Drawing<Msg>,
  ingest: ChannelIngest | GuildIngest,
): Shown<Msg> => Badge(html.span, { tone: TONE[ingest] }).children(messages.text(ingest));
