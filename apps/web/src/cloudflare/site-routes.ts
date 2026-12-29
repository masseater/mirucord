import {
  DASHBOARD_PATH,
  PRIVACY_PATH,
  SELF_HOST_PATH,
  SITE_HOST,
  TECH_PATH,
  TERMS_PATH,
} from "@repo/shared-util-site";
import { Array as Arr, pipe } from "effect";

/** @hime5 web.cloudflare.site-routes.site-paths */
const SITE_PATHS = [
  DASHBOARD_PATH,
  "/mcp/consent",
  "/sign-in",
  PRIVACY_PATH,
  TERMS_PATH,
  SELF_HOST_PATH,
  TECH_PATH,
  "/assets/",
  "/icon-",
  "/icon.svg",
  "/manifest.webmanifest",
  "/_api/",
  "/_health",
  "/_og/",
  "/_plover/",
  "/_otlp/",
  "/_ready",
  "/_reports",
  "/_rpc",
  "/_speculation-rules",
  "/_subprocessors.json",
] as const;

export const siteRoutes = (): readonly Readonly<{ pattern: string }>[] =>
  pipe(
    SITE_PATHS,
    Arr.map((path) => ({ pattern: `${SITE_HOST}${path}*` })),
    Arr.prepend({ pattern: `${SITE_HOST}/` }),
  );
