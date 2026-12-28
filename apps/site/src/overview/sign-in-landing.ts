import { Array as Arr, Option } from "effect";

import type { Dashboard } from "#/contract/index.ts";

/** @hime5 site.overview.sign-in-landing.landing */
export type Landing =
  | Readonly<{ status: "stay" }>
  | Readonly<{ status: "tidy" }>
  | Readonly<{ status: "consent"; guildId: string }>;

const STAY: Landing = { status: "stay" };
const TIDY: Landing = { status: "tidy" };

const awaitingGuildOf = (dashboard: Dashboard): Option.Option<string> => {
  if (dashboard.status !== "ready") {
    return Option.none();
  }
  return Arr.findFirst(dashboard.guilds, ({ ingest }) => ingest === "awaiting").pipe(
    Option.map(({ id }) => id),
  );
};

export const landingOf = ({
  dashboard,
  from,
}: Readonly<{ dashboard: Dashboard; from: "signIn" | "elsewhere" }>): Landing => {
  if (from !== "signIn") {
    return STAY;
  }
  return Option.match(awaitingGuildOf(dashboard), {
    onNone: () => TIDY,
    onSome: (guildId): Landing => ({ status: "consent", guildId }),
  });
};
