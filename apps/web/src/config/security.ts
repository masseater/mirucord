import {
  assetHeaders,
  contentSecurityPolicy,
  securityHeaders,
} from "@r_masseater/workers-otel/security-headers";
import { RouteBases } from "discord-api-types/v10";
import { Array as Arr } from "effect";

import { HOME_ASSETS } from "./home-assets.ts";

/** @hime5 web.shared.config.security.page-headers */
export const PAGE_HEADERS = securityHeaders({ credentialless: true });

export const pagePolicy = (nonce: string): string =>
  contentSecurityPolicy({
    script: [`'nonce-${nonce}'`],
    style: [`'nonce-${nonce}'`],
    image: [RouteBases.cdn],
  });

/** @hime5 web.shared.config.security.response-headers */
export const RESPONSE_HEADERS = {
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cache-Control": "no-cache, no-store, must-revalidate",
} as const;

/** @hime5 web.shared.config.security.asset-headers */
export const ASSET_HEADERS = Arr.join(
  [
    assetHeaders({ page: PAGE_HEADERS }),
    `/${HOME_ASSETS}/*`,
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ],
  "\n",
);
