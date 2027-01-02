import { verbatim } from "@r_masseater/plover";
import { ButtonLink, Cluster, List, Stack, Text } from "@r_masseater/plover/ui";
import { MCP_URL, ONBOARDING_STEPS, SAMPLE_PROMPT } from "@repo/shared-util-site";
import { Array as Arr, Match, pipe } from "effect";

import type { ManagedGuild, ReadyDashboard } from "#/contract/index.ts";
import { CopyBlock, IconLine, Panel } from "#/ui/index.ts";
import type { Html, View } from "#/ui/index.ts";

import { guildHref } from "./guild-href.ts";
import { messages } from "./messages.ts";
import { nextStepsOf } from "./next-steps.ts";
import type { ConsentStep, RegisterStep } from "./next-steps.ts";

const { text } = messages;

/** @hime5 site.overview.guidance-panel.lines */
type Lines = readonly View.Content<never>[];

const doneLine = (html: Html.H<never>): View.Content<never> =>
  IconLine(html, { icon: "done", text: text("stepDone") });

const stepOf = (html: Html.H<never>, title: string, lines: Lines): View.Content<never> => {
  const name = Text(html.p, { bold: true }).children(verbatim(title));
  return html.li.children(Stack(html.div, { gap: "sm", align: "start" }).children(name, ...lines));
};

const consentLink =
  (html: Html.H<never>) =>
  ({ id, name }: ManagedGuild): View.Content<never> =>
    ButtonLink(html, { href: guildHref(id), size: "sm" }).children(text("consentTo", { name }));

const consentLines = (html: Html.H<never>, consent: ConsentStep, inviteUrl: string): Lines =>
  Match.value(consent).pipe(
    Match.discriminatorsExhaustive("status")({
      done: () => [doneLine(html)],
      awaiting: ({ guilds }) => {
        const links = pipe(guilds, Arr.map(consentLink(html)));
        return [Cluster(html.div, { gap: "sm" }).children(...links)];
      },
      invite: () => [
        IconLine(html, { icon: "admin", text: text("adminOnly"), quiet: true }),
        ButtonLink(html, { href: inviteUrl, external: true, size: "sm" }).children(text("invite")),
      ],
    }),
  );

const registerLines = (html: Html.H<never>, { status }: RegisterStep): Lines => {
  if (status === "done") {
    return [doneLine(html)];
  }
  return [CopyBlock(html, { key: "url", props: { text: MCP_URL } })];
};

/** @stability experimental */
export const guidancePanel = (
  html: Html.H<never>,
  dashboard: ReadyDashboard,
): View.Content<never> => {
  const steps = nextStepsOf(dashboard);
  if (steps.status === "finished") {
    return Panel(html, text("urlTitle"), [
      CopyBlock(html, { key: "url", props: { text: MCP_URL } }),
    ]);
  }
  const consent = consentLines(html, steps.consent, dashboard.inviteUrl);
  const register = registerLines(html, steps.register);
  const ask = [CopyBlock(html, { key: "sample", props: { text: SAMPLE_PROMPT } })];
  return Panel(html, text("nextSteps"), [
    List(html.ol, { marker: "decimal", gap: "md" }).children(
      stepOf(html, ONBOARDING_STEPS.consent.title, consent),
      stepOf(html, ONBOARDING_STEPS.register.title, register),
      stepOf(html, ONBOARDING_STEPS.ask.title, ask),
    ),
  ]);
};
