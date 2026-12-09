import { Effect } from "effect";

import { loadConsentDetail } from "#/scope/index.server";

import { SCOPE_OF_CONSENT } from "./channel-ingest.ts";
import type { ConsentScope } from "./consent-scope.ts";

export const loadScope = (guildId: string): Effect.Effect<ConsentScope> =>
  loadConsentDetail(guildId).pipe(Effect.map(({ status }) => SCOPE_OF_CONSENT[status]));
