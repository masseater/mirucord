import { APP_NAME } from "./app-name.ts";
import { checkAppPrefix } from "./check-app-prefix.ts";

/** @hime5 util-app-name.index.require-app-prefix */
export const requireAppPrefix = checkAppPrefix(APP_NAME);

export { APP_NAME, ENV_PREFIX, PREFIX } from "./app-name.ts";
