import { page, pages } from "@r_masseater/plover";
import { Heading, Main, Text } from "@r_masseater/plover/ui";
import { Option } from "effect";

import { messages } from "#/messages.ts";
import { SiteRoute } from "#/routes.ts";
import {
  ConsentPage,
  DashboardPage,
  GuildPage,
  LandingPage,
  PrivacyPage,
  SelfHostPage,
  SignInPage,
  TechPage,
  TermsPage,
} from "#/screens.ts";
import { shell } from "#/shell.ts";

const { text } = messages;

/**
 * @hime5 site.app.app
 * @stability experimental
 */
export const app = pages(SiteRoute, {
  pages: {
    Landing: page(LandingPage, {
      head: () => ({
        title: text("landing"),
        description: text("landingDescription"),
      }),
    }),
    Dashboard: page(DashboardPage, {
      props: ({ search }) => ({ justSignedIn: search.from === "signIn" }),
      head: () => ({
        title: text("dashboard"),
        description: text("dashboardDescription"),
      }),
    }),
    Guild: page(GuildPage, {
      props: ({ params }) => ({ guildId: params.guildId }),
      head: () => ({
        title: text("guild"),
        description: text("guildDescription"),
      }),
    }),
    SignIn: page(SignInPage, {
      props: ({ search }) => ({ clientId: Option.fromUndefinedOr(search.client_id) }),
      head: () => ({
        title: text("signIn"),
        description: text("signInDescription"),
      }),
    }),
    Consent: page(ConsentPage, {
      props: ({ search }) => ({ clientId: Option.fromUndefinedOr(search.client_id) }),
      head: () => ({
        title: text("consent"),
        description: text("consentDescription"),
      }),
    }),
    SelfHost: page(SelfHostPage, {
      head: () => ({
        title: text("selfHost"),
        description: text("selfHostDescription"),
      }),
    }),
    Tech: page(TechPage, {
      head: () => ({
        title: text("tech"),
        description: text("techDescription"),
      }),
    }),
    Privacy: page(PrivacyPage, {
      head: () => ({
        title: text("privacy"),
        description: text("privacyDescription"),
      }),
    }),
    Terms: page(TermsPage, {
      head: () => ({
        title: text("terms"),
        description: text("termsDescription"),
      }),
    }),
  },
  notFound: {
    head: () => ({
      title: text("notFound"),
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
  csp: { image: ["https://cdn.discordapp.com"] },
});
