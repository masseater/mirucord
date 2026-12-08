export { loadConsentDetail } from "#/shared/scope/api/consent-detail.server";
export { readableGuilds } from "#/shared/scope/api/scope.server";
export type { GuildScope } from "#/shared/scope/api/scope.server";
export { spanScopeOf } from "#/shared/scope/api/span-scope.server";
export {
  DISCORD_UNAVAILABLE,
  ingestById,
  ingestOf,
  notFullyIngested,
  readableChannels,
  withChannel,
  withScope,
} from "#/shared/scope/api/tool-scope.server";
