import {
  SECURITY_HEADERS_CREDENTIALLESS,
  assetHeaders,
  contentSecurityPolicy,
} from "@r_masseater/masseater-utils/security-headers";
import { RouteBases } from "discord-api-types/v10";

/** @hime5 web.shared.config.security.page-headers */
export const PAGE_HEADERS = SECURITY_HEADERS_CREDENTIALLESS;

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
export const ASSET_HEADERS = assetHeaders({ page: PAGE_HEADERS });
