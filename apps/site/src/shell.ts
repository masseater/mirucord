import { layout, verbatim } from "@r_masseater/plover";
import { Cluster, Link, Page, Stack, Text } from "@r_masseater/plover/ui";
import {
  DASHBOARD_PATH,
  PRIVACY_PATH,
  SERVICE_NAME,
  SITE_HOST,
  TERMS_PATH,
} from "@repo/shared-util-site";
import { Match, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { messages } from "#/messages.ts";
import { SiteRoute } from "#/routes.ts";
import { Mascot } from "#/ui/index.ts";

const { text } = messages;

/** @hime5 site.shell.brand-size */
const BRAND_SIZE = 32;

/** @hime5 site.shell.landing */
const LANDING = "/";

const brand = (html: Html.H<never>): View.Content<never> => {
  const name = Text(html.span, { size: "lg", bold: true, display: true });
  const mascot = Mascot(html, { size: BRAND_SIZE });
  return Link(html, { href: LANDING, quiet: true }).children(
    Cluster(name, { gap: "xs", align: "center" }).children(mascot, verbatim(SERVICE_NAME)),
  );
};

const topBar = (html: Html.H<never>): View.Content<never> => {
  const dashboard = Link(html, { href: DASHBOARD_PATH, quiet: true }).children(text("dashboard"));
  const bar = Cluster(html.nav, { justify: "between", align: "center" });
  return Page(html.header, { width: "md" }).children(bar.children(brand(html), dashboard));
};

const footer = (html: Html.H<never>): View.Content<never> => {
  const host = html.span.children(verbatim(SITE_HOST));
  const privacy = Link(html, { href: PRIVACY_PATH, quiet: true }).children(text("privacy"));
  const terms = Link(html, { href: TERMS_PATH, quiet: true }).children(text("terms"));
  const line = Text(html.div, { size: "sm", quiet: true });
  return Page(html.footer, { width: "md" }).children(
    Cluster(line, { gap: "lg" }).children(host, privacy, terms),
  );
};

/**
 * @stability experimental
 */
export const shell = layout(SiteRoute, {
  name: "SiteShell",
  view: (html, page, route) =>
    pipe(
      Match.value(route),
      Match.tag("Landing", () => page),
      Match.orElse(() => Stack(html.div, { gap: "lg" }).children(topBar(html), page, footer(html))),
    ),
});
