import { verbatim } from "@r_masseater/plover";
import { Cluster, Link, Stack, Surface, Text } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { ManagedGuild, ReadableGuild } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { GuildIcon, IngestBadge } from "#/guild-parts/index.ts";

import { EraseOwnMessages } from "./erase-own-messages.ts";
import { guildHref } from "./guild-href.ts";

const nameOf = (html: Html.H<never>, name: string): View.Content<never> =>
  Text(html.span, { bold: true }).attr("translate", "no").children(verbatim(name));

/** @stability experimental */
export const managedCard =
  (html: Html.H<never>) =>
  (guild: ManagedGuild): View.Content<never> => {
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
  (html: Html.H<never>) =>
  (guild: ReadableGuild): Drawn<never> => {
    const { id: guildId, name } = guild;
    const row = Cluster(html.div, { gap: "md", align: "center", nowrap: true });
    return Surface(html.div, { padding: "md", gap: "md" }).children(
      row.children(GuildIcon(html, guild), nameOf(html, name)),
      EraseOwnMessages(html, { key: guildId, props: { guildId, name } }),
    );
  };
