import { DASHBOARD_PATH } from "@repo/shared-util-site";
import { Match } from "effect";
import type { Html } from "effect/ui/html";

import { SignInPanel } from "#/auth/index.ts";
import type { GuildPage, GuildSettings } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { MascotTip, Panel } from "#/ui/index.ts";
import type { Label } from "#/ui/index.ts";

import { ConsentForm } from "./consent/index.ts";
import { grantedPanels } from "./granted-panels.ts";
import { messages } from "./messages.ts";

const { text } = messages;

const tipOf = (ingest: GuildSettings["ingest"]): Label =>
  Match.value(ingest).pipe(
    Match.when("awaiting", () => text("tipAwaiting")),
    Match.when("done", () => text("tipDone")),
    Match.when("withdrawing", () => text("tipWithdrawing")),
    Match.orElse(() => text("tipCollecting")),
  );

const panelsOf = (html: Html.H<never>, settings: GuildSettings): readonly Drawn<never>[] =>
  Match.value(settings.consent).pipe(
    Match.discriminatorsExhaustive("status")({
      awaiting: (): readonly Drawn<never>[] => [ConsentForm(html, { props: { settings } })],
      withdrawing: () => [Panel<never, never>(html, text("withdrawing"), [])],
      granted: ({ grantedAt }) => grantedPanels(html, settings, grantedAt),
    }),
  );

/** @stability experimental */
export const guildView = (
  html: Html.H<never>,
  guildId: string,
  found: GuildPage,
): readonly Drawn<never>[] =>
  Match.value(found).pipe(
    Match.discriminatorsExhaustive("status")({
      signedOut: (): readonly Drawn<never>[] =>
        SignInPanel(html, { to: `${DASHBOARD_PATH}/${guildId}` }),
      notManaged: () => [MascotTip(html, text("notManaged"))],
      ready: ({ settings }) => [
        MascotTip(html, tipOf(settings.ingest)),
        ...panelsOf(html, settings),
      ],
    }),
  );
