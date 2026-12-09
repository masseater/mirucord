import { Array, pipe } from "effect";

import { INGESTING } from "#/guild-ingest";
import type { GuildIngest } from "#/guild-ingest";

import type { ReadyDashboard } from "./next-steps.ts";

/** @hime5 web.features.dashboard.overview.model.dashboard-tip.withdrawing-tip */
const WITHDRAWING_TIP = "削除中だよ！";
/** @hime5 web.features.dashboard.overview.model.dashboard-tip.ingesting-tip */
const INGESTING_TIP = "思い出を集めてるよ";
const INGESTING_GUILDS: ReadonlySet<GuildIngest> = new Set(INGESTING);

export const tipFor = ({ name, guilds }: ReadyDashboard): string => {
  if (
    pipe(
      guilds,
      Array.some(({ ingest }) => ingest === "withdrawing"),
    )
  ) {
    return WITHDRAWING_TIP;
  }
  if (
    pipe(
      guilds,
      Array.some(({ ingest }) => INGESTING_GUILDS.has(ingest)),
    )
  ) {
    return INGESTING_TIP;
  }
  return `${name}さん、おかえり！`;
};
