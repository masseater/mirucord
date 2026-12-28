import { shown } from "@r_masseater/plover";
import { Heading, Main, Stack } from "@r_masseater/plover/ui";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { keepSession, NoModel } from "#/auth/index.ts";
import { ReadGuildPage } from "#/dashboard-api/index.ts";

import { backLink } from "./back-link.ts";
import { guildTitle } from "./guild-title.ts";
import { guildView } from "./guild-view.ts";

/** @stability experimental */
export const GuildPage = Html.component({
  name: "GuildPage",
  props: Schema.Struct({ guildId: Schema.String }),
  model: NoModel,
  message: Schema.Never,
  queries: {
    page: { query: ReadGuildPage, args: ({ props: { guildId } }) => ({ guildId }) },
  },
}).make({
  init: keepSession,
  update: (step) => step.model,
  view: (html) => {
    const { guildId } = html.props;
    const { page } = html.queries;
    return Main(html, { width: "md", gap: "lg" }).children(
      backLink(html),
      Heading(html, { level: 1 }).children(guildTitle(page)),
      shown(html, page, (found) =>
        Stack(html.div, { gap: "lg" }).children(...guildView(html, guildId, found)),
      ),
    );
  },
});
