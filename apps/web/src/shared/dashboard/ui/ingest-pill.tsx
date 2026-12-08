import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/shared/config";
import type { SettingsChannel } from "#/shared/dashboard/index.server";
import { Pill } from "#/shared/dashboard/ui/pill";
import type { GuildIngest } from "#/shared/guild-ingest";

const INGEST = {
  unreadable: { label: `${MASCOT_NAME}が見られないチャンネル`, tone: "bg-dc-active text-dc-muted" },
  awaiting: { label: "同意待ち", tone: "bg-dc-active text-dc-muted" },
  withdrawing: { label: "削除中", tone: "bg-pink" },
  paused: {
    label: "30 日後に削除",
    tone: "bg-pink",
  },
  cleared: {
    label: "停止中",
    tone: "bg-dc-active text-dc-text",
  },
  waiting: { label: "取り込み待ち", tone: "bg-butter" },
  backfilling: { label: "取り込み中", tone: "bg-sky" },
  done: { label: "取り込み済み", tone: "bg-mint" },
} as const;

export const IngestPill = ({
  ingest,
}: Readonly<{ ingest: SettingsChannel["ingest"] | GuildIngest }>): ReactNode => (
  <Pill tone={INGEST[ingest].tone}>{INGEST[ingest].label}</Pill>
);
