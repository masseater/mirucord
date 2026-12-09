import { Array, Option, Schema } from "effect";

import type { Dashboard } from "#/shared/dashboard/dashboard.server";

/** @hime5 web.features.dashboard.overview.model.sign-in-landing.dashboard-search-schema */
const DashboardSearchSchema = Schema.Struct({ from: Schema.optional(Schema.Literal("signIn")) });

export type DashboardSearch = typeof DashboardSearchSchema.Type;

/** @hime5 web.features.dashboard.overview.model.sign-in-landing.landing */
export type Landing =
  | Readonly<{ status: "stay" }>
  | Readonly<{ status: "tidy" }>
  | Readonly<{ status: "consent"; guildId: string }>;

/** @hime5 web.features.dashboard.overview.model.sign-in-landing.validate-dashboard-search */
export const validateDashboardSearch = Schema.toStandardSchemaV1(DashboardSearchSchema);

const STAY: Landing = { status: "stay" };
const TIDY: Landing = { status: "tidy" };

const awaitingGuildOf = (dashboard: Dashboard): Option.Option<string> => {
  if (dashboard.status !== "ready") {
    return Option.none();
  }
  return Array.findFirst(dashboard.guilds, ({ ingest }) => ingest === "awaiting").pipe(
    Option.map(({ id }) => id),
  );
};

export const landingOf = ({
  dashboard,
  search,
}: Readonly<{ dashboard: Dashboard; search: DashboardSearch }>): Landing => {
  if (search.from !== "signIn") {
    return STAY;
  }
  return Option.match(awaitingGuildOf(dashboard), {
    onNone: () => TIDY,
    onSome: (guildId): Landing => ({ status: "consent", guildId }),
  });
};
