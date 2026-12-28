import { Match, Option, Schema } from "effect";
import { Command, Router } from "effect/ui";
import { Html } from "effect/ui/html";

import type { Drawn } from "#/dashboard-api/index.ts";
import { SiteRoute } from "#/routes.ts";
import type { Drawing } from "#/ui/index.ts";

import type { Landing } from "./sign-in-landing.ts";

const targetOf = (guildId: Option.Option<string>): typeof SiteRoute.Type =>
  Option.match(guildId, {
    onNone: (): typeof SiteRoute.Type => SiteRoute.Dashboard({}),
    onSome: (found) => SiteRoute.Guild({ params: { guildId: found } }),
  });

const LandingRedirect = Html.component({
  name: "LandingRedirect",
  props: Schema.Struct({ guildId: Schema.Option(Schema.String) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: (step) => {
    const move = Router.replace(SiteRoute, targetOf(step.props.guildId));
    return step.set({}).run(move.pipe(Command.skipOnServer, Command.asNoop));
  },
  update: (step) => step.model,
  view: (html) => html.span,
});

/** @stability experimental */
export const landingRedirects = (html: Drawing<never>, landing: Landing): readonly Drawn<never>[] =>
  Match.value(landing).pipe(
    Match.discriminatorsExhaustive("status")({
      stay: (): readonly Drawn<never>[] => [],
      tidy: () => [LandingRedirect(html, { props: { guildId: Option.none() } })],
      consent: ({ guildId }) => [
        LandingRedirect(html, { props: { guildId: Option.some(guildId) } }),
      ],
    }),
  );
