import { verbatim } from "@r_masseater/plover";
import { Cluster, Link, Stack, Surface, Text } from "@r_masseater/plover/ui";

import type { ManagedGuild, ReadableGuild } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { GuildIcon, IngestBadge } from "#/guild-parts/index.ts";
import type { Drawing, Shown } from "#/ui/index.ts";

import { EraseOwnMessages } from "./erase-own-messages.ts";
import { guildHref } from "./guild-href.ts";

const nameOf = (html: Drawing<never>, name: string): Shown<never> =>
  Text(html.span, { bold: true }).attr("translate", "no").children(verbatim(name));

/** @stability experimental */
export const managedCard =
  (html: Drawing<never>) =>
  (guild: ManagedGuild): Shown<never> => {
    const link = Link(html, { href: guildHref(guild.id), quiet: true });
    const facts = Stack(html.span, { gap: "xs", align: "start" }).children(
      nameOf(html, guild.name),
      IngestBadge(html, guild.ingest),
    );
    const row = Cluster(html.span, { gap: "md", align: "center", nowrap: true });
    return Surface(link, { padding: "md" }).children(row.children(GuildIcon(html, guild), facts));
  };

/** @stability experimental */
export const readableCard =
  (html: Drawing<never>) =>
  (guild: ReadableGuild): Drawn<never> => {
    const { id: guildId, name } = guild;
    const row = Cluster(html.div, { gap: "md", align: "center", nowrap: true });
    return Surface(html.div, { padding: "md", gap: "md" }).children(
      row.children(GuildIcon(html, guild), nameOf(html, name)),
      EraseOwnMessages(html, { key: guildId, props: { guildId, name } }),
    );
  };
