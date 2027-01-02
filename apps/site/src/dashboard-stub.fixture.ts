import { ingestBeforeConsent } from "@repo/dashboard-util-contract";
import { Effect, Option, Schema } from "effect";

import type { Dashboard, GuildPage, LinkedAccounts } from "#/contract/index.ts";

/** @hime5 site.dashboard-stub.fixture.state-cookie */
export const STATE_COOKIE = "state";

/** @hime5 site.dashboard-stub.fixture.no-icon */
const NO_ICON: string | null = Option.getOrNull(Option.none<string>());

/** @hime5 site.dashboard-stub.fixture.guild */
const GUILD = {
  id: "700",
  name: "ゲーム部",
  iconUrl: NO_ICON,
  ingest: ingestBeforeConsent(),
} as const;

/** @hime5 site.dashboard-stub.fixture.channel */
const CHANNEL = {
  id: "1",
  name: "雑談",
  categoryId: "",
  ingest: ingestBeforeConsent(),
  botPost: "allowed",
  kind: "text",
} as const;

/** @hime5 site.dashboard-stub.fixture.answers */
type Answers = Readonly<{
  dashboard: Dashboard;
  guildPage: GuildPage;
  linkedAccounts: LinkedAccounts;
}>;

/** @hime5 site.dashboard-stub.fixture.signed-out */
const signedOut: Answers = {
  dashboard: { status: "signedOut" },
  guildPage: { status: "signedOut" },
  linkedAccounts: { status: "signedOut" },
};

/** @hime5 site.dashboard-stub.fixture.awaiting */
const awaiting: Answers = {
  dashboard: {
    status: "ready",
    name: "kenta",
    guilds: [GUILD],
    inviteUrl: "https://discord.com/oauth2/authorize",
    readable: { status: "ready", guilds: [] },
    apps: [],
  },
  guildPage: {
    status: "ready",
    settings: {
      id: GUILD.id,
      name: GUILD.name,
      categories: [],
      channels: [CHANNEL],
      consent: { status: "awaiting" },
      ingest: ingestBeforeConsent(),
      storedMessages: 0,
    },
  },
  linkedAccounts: { status: "idle", published: [] },
};

/** @hime5 site.dashboard-stub.fixture.states */
const STATES = { signedOut, awaiting } as const;

/** @hime5 site.dashboard-stub-fixture.stub-state */
export type StubState = keyof typeof STATES | "down";

const moduleOf = (states: string): string => `
import { WorkerEntrypoint } from "cloudflare:workers";
const states = ${states};
const stateOf = (caller) => {
  const found = states[(caller.get("cookie") ?? "").split("${STATE_COOKIE}=")[1]];
  if (!found) throw new Error("the web Worker is down");
  return found;
};
export class Dashboard extends WorkerEntrypoint {
  dashboard(caller) { return stateOf(caller).dashboard; }
  guildPage(caller) { return stateOf(caller).guildPage; }
  invite() { return { status: "open", url: "https://discord.com/oauth2/authorize" }; }
  linkedAccounts(caller) { return stateOf(caller).linkedAccounts; }
  eraseMessages(caller) { stateOf(caller); return { status: "erased" }; }
}
export default { fetch: () => new Response("web") };
`;

/** @hime5 site.dashboard-stub.fixture.stub-module */
export const stubModule = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown))(STATES).pipe(
  Effect.map(moduleOf),
  Effect.orDie,
);
