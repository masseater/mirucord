import { shown, verbatim } from "@r_masseater/plover";
import { Heading, Main, Stack } from "@r_masseater/plover/ui";
import { DASHBOARD_NAME } from "@repo/shared-util-site";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { keepSession, NoModel } from "#/auth/index.ts";
import { ReadDashboard } from "#/dashboard-api/index.ts";

import { dashboardView } from "./dashboard-view.ts";
import { landingRedirects } from "./landing-redirect.ts";
import { landingOf } from "./sign-in-landing.ts";

/** @stability experimental */
export const DashboardPage = Html.component({
  name: "DashboardPage",
  props: Schema.Struct({ justSignedIn: Schema.Boolean }),
  model: NoModel,
  message: Schema.Never,
  queries: { dashboard: { query: ReadDashboard, args: () => ({}) } },
}).make({
  init: keepSession,
  update: (step) => step.model,
  view: (html) => {
    const body = shown(html, html.queries.dashboard, (dashboard) => {
      const redirects = landingRedirects(
        html,
        landingOf({ dashboard, justSignedIn: html.props.justSignedIn }),
      );
      const view = Stack(html.div, { gap: "lg" }).children(...dashboardView(html, dashboard));
      return html.div.children(...redirects, view);
    });
    return Main(html, { width: "md", gap: "lg" }).children(
      Heading(html, { level: 1 }).children(verbatim(DASHBOARD_NAME)),
      body,
    );
  },
});
