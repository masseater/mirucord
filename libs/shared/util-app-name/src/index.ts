import { APP_NAME } from "./app-name.ts";
import { checkAppPrefix } from "./check-app-prefix.ts";

export const requireAppPrefix = checkAppPrefix(APP_NAME);

export { APP_NAME, ENV_PREFIX, PREFIX } from "./app-name.ts";
