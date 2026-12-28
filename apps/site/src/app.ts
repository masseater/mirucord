import { page, pages } from "@r_masseater/plover";
import { Heading, Main, Text } from "@r_masseater/plover/ui";
import { SERVICE_NAME, SITE_ORIGIN } from "@repo/shared-util-site";
import { Option } from "effect";

import { messages } from "#/messages.ts";
import { SiteRoute } from "#/routes.ts";
import {
  ConsentPage,
  DashboardPage,
  GuildPage,
  PrivacyPage,
  SelfHostPage,
  SignInPage,
  TechPage,
  TermsPage,
} from "#/screens.ts";
import { shell } from "#/shell.ts";
import { theme } from "#/theme.ts";

const { text } = messages;

/**
 * @hime5 site.app.app
 * @stability experimental
 */
export const app = pages(SiteRoute, {
  pages: {
    Dashboard: page(DashboardPage, {
      props: ({ search }) => ({ from: search.from ?? "elsewhere" }),
      head: () => ({
        title: text("titled", { name: text("dashboard") }),
        description: text("dashboardDescription"),
      }),
    }),
    Guild: page(GuildPage, {
      props: ({ params }) => ({ guildId: params.guildId }),
      head: () => ({
        title: text("titled", { name: text("guild") }),
        description: text("guildDescription"),
      }),
    }),
    SignIn: page(SignInPage, {
      props: ({ search }) => ({ clientId: Option.fromUndefinedOr(search.client_id) }),
      head: () => ({
        title: text("titled", { name: text("signIn") }),
        description: text("signInDescription"),
      }),
    }),
    Consent: page(ConsentPage, {
      props: ({ search }) => ({ clientId: Option.fromUndefinedOr(search.client_id) }),
      head: () => ({
        title: text("titled", { name: text("consent") }),
        description: text("consentDescription"),
      }),
    }),
    SelfHost: page(SelfHostPage, {
      head: () => ({
        title: text("titled", { name: text("selfHost") }),
        description: text("selfHostDescription"),
      }),
    }),
    Tech: page(TechPage, {
      head: () => ({
        title: text("titled", { name: text("tech") }),
        description: text("techDescription"),
      }),
    }),
    Privacy: page(PrivacyPage, {
      head: () => ({
        title: text("titled", { name: text("privacy") }),
        description: text("privacyDescription"),
      }),
    }),
    Terms: page(TermsPage, {
      head: () => ({
        title: text("titled", { name: text("terms") }),
        description: text("termsDescription"),
      }),
    }),
  },
  notFound: {
    head: () => ({
      title: text("titled", { name: text("notFound") }),
      description: text("notFoundDescription"),
    }),
    view: (html) =>
      Main(html, { width: "md", gap: "md" }).children(
        Heading(html, { level: 1 }).children(text("notFound")),
        Text(html.p).children(text("notFoundDescription")),
      ),
  },
  shell,
  i18n: messages,
  theme,
  site: { name: SERVICE_NAME },
  csp: { image: ["https://cdn.discordapp.com"] },
  visibility: {
    origin: SITE_ORIGIN,
    image: "/icon-512.png",
    indexed: false,
    routes: [
      "/dashboard",
      "/dashboard/:guildId",
      "/sign-in",
      "/mcp/consent",
      "/privacy",
      "/terms",
      "/self-host",
      "/tech",
    ],
  },
});
