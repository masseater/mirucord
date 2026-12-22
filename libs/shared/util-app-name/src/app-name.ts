import { pipe, String as Str } from "effect";

/** @hime5 util-app-name.app-name.app-name */
const APP_NAME = "mirucord";

export const appName = (): typeof APP_NAME => APP_NAME;

export const prefixesOf = (name: string): Readonly<{ prefix: string; envPrefix: string }> => ({
  prefix: `${name}-`,
  envPrefix: `${pipe(name, Str.replaceAll("-", "_"))}_`,
});

const { prefix: PREFIX, envPrefix: ENV_PREFIX } = prefixesOf(APP_NAME);

export const prefix = (): typeof PREFIX => PREFIX;

export const envPrefix = (): typeof ENV_PREFIX => ENV_PREFIX;
