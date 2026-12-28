import { Cluster, Text } from "@r_masseater/plover/ui";
import { MCP_URL } from "@repo/shared-util-site";

import type { GuildSettings } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { CopyBlock, dateText, Panel } from "#/ui/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { ingestPanel } from "./ingest-panel.ts";
import { messages } from "./messages.ts";
import { RevokeNow } from "./revoke-consent.ts";

const { text } = messages;

/** @stability experimental */
export const grantedPanels = (
  html: Drawing<never>,
  settings: GuildSettings,
  grantedAt: number,
): readonly Drawn<never>[] => {
  const { id: guildId, name } = settings;
  const label = html.dt.children(text("grantedAt"));
  const date = html.dd.children(dateText(grantedAt));
  const facts = Text(html.dl, { size: "sm" });
  return [
    Panel(html, text("granted"), [Cluster(facts, { gap: "md" }).children(label, date)]),
    Panel(html, text("share"), [CopyBlock(html, { props: { text: MCP_URL } })]),
    ingestPanel(html, settings),
    RevokeNow(html, { props: { guildId, name } }),
  ];
};
