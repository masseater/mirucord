import {
  SECURITY_HEADERS_CREDENTIALLESS,
  SERVER_RESPONSE_HEADERS,
  assetHeaders,
  contentSecurityPolicy,
} from "@r_masseater/masseater-utils/security-headers";
import { RouteBases } from "discord-api-types/v10";

export const PAGE_HEADERS = SECURITY_HEADERS_CREDENTIALLESS;

export const pagePolicy = (nonce: string): string =>
  contentSecurityPolicy({
    script: [`'nonce-${nonce}'`],
    style: [`'nonce-${nonce}'`],
    image: [RouteBases.cdn],
  });

export const RESPONSE_HEADERS = {
  ...SERVER_RESPONSE_HEADERS,
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cache-Control": "no-cache, no-store, must-revalidate",
} as const;

export const ASSET_HEADERS = assetHeaders({ page: PAGE_HEADERS });
