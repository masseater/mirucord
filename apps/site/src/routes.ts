import { Schema } from "effect";
import { Route } from "effect/ui";

/** @hime5 site.routes.landing-search */
const LandingSearch = { from: Schema.Literal("signIn").pipe(Schema.optional) };

/** @hime5 site.routes.client-search */
const ClientSearch = { client_id: Schema.String.pipe(Schema.optional) };

/**
 * @hime5 site.routes.site-route
 * @stability experimental
 */
export const SiteRoute = Route.union({
  Landing: Route.make("/"),
  Dashboard: Route.make("/dashboard", { search: LandingSearch }),
  Guild: Route.make("/dashboard/:guildId", { params: { guildId: Schema.String } }),
  SignIn: Route.make("/sign-in", { search: ClientSearch }),
  Consent: Route.make("/mcp/consent", { search: ClientSearch }),
  Privacy: Route.make("/privacy"),
  Terms: Route.make("/terms"),
  SelfHost: Route.make("/self-host"),
  Tech: Route.make("/tech"),
  NotFound: Route.make("/*"),
});
