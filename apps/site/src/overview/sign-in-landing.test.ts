import { expect, it } from "vite-plus/test";

import type { Dashboard, GuildIngest } from "#/contract/index.ts";

import { landingOf } from "./sign-in-landing.ts";

const ready = (ingest: GuildIngest): Dashboard => ({
  status: "ready",
  name: "kenta",
  guilds: [{ id: "700", name: "game", iconUrl: "https://example.com/icon.webp", ingest }],
  inviteUrl: "https://discord.com/oauth2/authorize",
  readable: { status: "ready", guilds: [] },
  apps: [],
});

it("sends someone who just signed in to the server waiting for their consent", () => {
  expect(landingOf({ dashboard: ready("awaiting"), justSignedIn: true })).toStrictEqual({
    status: "consent",
    guildId: "700",
  });
});

it("keeps a fresh sign-in on the dashboard when nothing waits for consent", () => {
  expect(landingOf({ dashboard: ready("done"), justSignedIn: true })).toStrictEqual({
    status: "tidy",
  });
});

it("never moves someone who opened the dashboard on their own", () => {
  expect(landingOf({ dashboard: ready("awaiting"), justSignedIn: false })).toStrictEqual({
    status: "stay",
  });
});
