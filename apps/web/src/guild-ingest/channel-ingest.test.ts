import { Array, Option, pipe } from "effect";
import { expect, it } from "vite-plus/test";

import type { ChannelIngest } from "#/contract";

import { forumRowOf, guildIngestOf, ingestOf } from "./channel-ingest.ts";
import type { IngestRow } from "./channel-ingest.ts";
import type { ConsentScope } from "./consent-scope.ts";

/** @hime5 web.test.shared.guild-ingest.channel-ingest.channel */
const CHANNEL = "100";
const GRANTED: ConsentScope = { status: "granted" };
const AWAITING: ConsentScope = { status: "awaiting" };
/** @hime5 web.test.shared.guild-ingest.channel-ingest.no-message */
const NO_MESSAGE = Option.getOrNull(Option.none<string>());

const row = (botAccess: IngestRow["botAccess"], newest: string | null): IngestRow => ({
  newest,
  backfill: "pending",
  botAccess,
});

it("pauses a channel the bot can no longer see after consent", () => {
  expect(ingestOf(GRANTED, row("hidden", CHANNEL))).toBe("paused");
});

it("tells a paused channel apart once its messages are gone", () => {
  expect(ingestOf(GRANTED, row("hidden", NO_MESSAGE))).toBe("cleared");
});

it("marks a hidden channel as unreadable before consent", () => {
  expect(ingestOf(AWAITING, row("hidden", NO_MESSAGE))).toBe("unreadable");
});

it("follows the backfill once consent covers a channel the bot can read", () => {
  expect(ingestOf(AWAITING, row("readable", NO_MESSAGE))).toBe("awaiting");
  expect(ingestOf(GRANTED, row("readable", NO_MESSAGE))).toBe("waiting");
  expect(ingestOf(GRANTED, row("readable", CHANNEL))).toBe("backfilling");
});

it("finishes a channel whose history holds no messages", () => {
  expect(ingestOf(GRANTED, { ...row("readable", NO_MESSAGE), backfill: "done" })).toBe("done");
});

/** @hime5 web.test.shared.guild-ingest.channel-ingest.forum */
const FORUM = { botAccess: "readable" as const };
const DONE_POST: IngestRow = { ...row("readable", CHANNEL), backfill: "done" };

it("follows the posts of a forum", () => {
  const empty = forumRowOf(FORUM, []);
  const halfway = forumRowOf(FORUM, [DONE_POST, row("readable", NO_MESSAGE)]);
  const finished = forumRowOf(FORUM, [DONE_POST, DONE_POST]);

  expect(ingestOf(GRANTED, empty)).toBe("waiting");
  expect(ingestOf(GRANTED, halfway)).toBe("backfilling");
  expect(ingestOf(GRANTED, finished)).toBe("done");
  expect(ingestOf(AWAITING, finished)).toBe("awaiting");
});

it("pauses a forum the bot can no longer see", () => {
  const hidden = forumRowOf({ botAccess: "hidden" }, [DONE_POST]);

  expect(ingestOf(GRANTED, hidden)).toBe("paused");
});

it("names a server by the consent until it is granted", () => {
  expect(guildIngestOf("awaiting", ["done"])).toBe("awaiting");
  expect(guildIngestOf("withdrawing", ["done"])).toBe("withdrawing");
});

const SERVERS: readonly (readonly ChannelIngest[])[] = [
  ["done", "paused"],
  ["done", "waiting"],
  ["done", "backfilling"],
  ["waiting", "unreadable"],
  [],
];

it("calls a server done only when no channel it reads is still pending", () => {
  expect(
    pipe(
      SERVERS,
      Array.map((channels) => guildIngestOf("granted", channels)),
    ),
  ).toStrictEqual(["done", "backfilling", "backfilling", "waiting", "done"]);
});
