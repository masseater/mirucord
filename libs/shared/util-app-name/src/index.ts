import { appName } from "./app-name.ts";
import { checkAppPrefix } from "./check-app-prefix.ts";

/** @hime5 util-app-name.index.require-app-prefix */
export const requireAppPrefix = checkAppPrefix(appName());

export { appName, envPrefix, prefix } from "./app-name.ts";
