import { lineSchema } from "@r_masseater/plover";
import type { Schema } from "effect";

/** @hime5 site.dashboard-api.snowflake.longest-snowflake */
const LONGEST_SNOWFLAKE = 20;

/** @internal */
export const snowflake = (): typeof Schema.String => lineSchema({ max: LONGEST_SNOWFLAKE });
