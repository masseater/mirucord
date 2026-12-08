import { Effect } from "effect";

import { SCOPE_OF_CONSENT } from "#/shared/guild-ingest/channel-ingest";
import type { ConsentScope } from "#/shared/guild-ingest/consent-scope";
import { loadConsentDetail } from "#/shared/scope/index.server";

export const loadScope = (guildId: string): Effect.Effect<ConsentScope> =>
  loadConsentDetail(guildId).pipe(Effect.map(({ status }) => SCOPE_OF_CONSENT[status]));
