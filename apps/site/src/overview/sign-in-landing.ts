import { Array as Arr, Option } from "effect";

import { isGuildAwaiting } from "#/contract/index.ts";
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
  return Arr.findFirst(dashboard.guilds, isGuildAwaiting).pipe(Option.map(({ id }) => id));
};

export const landingOf = ({
  dashboard,
  justSignedIn,
}: Readonly<{ dashboard: Dashboard; justSignedIn: boolean }>): Landing => {
  if (!justSignedIn) {
    return STAY;
  }
  return Option.match(awaitingGuildOf(dashboard), {
    onNone: () => TIDY,
    onSome: (guildId): Landing => ({ status: "consent", guildId }),
  });
};
