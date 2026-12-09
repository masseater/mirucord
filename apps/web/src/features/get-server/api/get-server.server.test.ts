import { it } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { Array, DateTime, Effect, Option, pipe, Schema } from "effect";
import { afterAll, beforeAll, expect } from "vite-plus/test";

import {
  A_OPEN,
  discordMembers,
  GUILD_A,
  seedScenario,
  SEEDED,
  userToolCaller,
} from "#/shared/guild-message/index.test.support";

import { registerListChannels } from "./deprecated.server.ts";
import { registerGetServer } from "./get-server.server.ts";

const callTool = userToolCaller([registerGetServer]);

/** @hime5 web.test.features.get-server.api.get-server-server.stored-at */
const StoredAt = Schema.NullOr(Schema.String);
/** @hime5 web.test.features.get-server.api.get-server-server.oldest-channel */
const OldestChannel = Schema.Struct({ id: Schema.String, oldestStoredAt: StoredAt });
/** @hime5 web.test.features.get-server.api.get-server-server.oldest */
const Oldest = Schema.Struct({ channels: Schema.Array(OldestChannel) });
const decodeOldest = Schema.decodeUnknownEffect(Oldest);

/** @hime5 web.test.features.get-server.api.get-server-server.network */
const network = setupNetwork();

beforeAll(() => {
  network.enable();
  network.use(discordMembers);
  return seedScenario();
});

afterAll(() => {
  network.disable();
});

it.effect("tells when the oldest stored message of each channel was posted", () =>
  Effect.gen(function* oldest() {
    const { channels } = yield* callTool({
      name: "get_server",
      args: { serverId: GUILD_A },
    }).pipe(
      Effect.map(({ structured }) => Option.getOrUndefined(structured)),
      Effect.flatMap(decodeOldest),
      Effect.orDie,
    );

    expect(
      pipe(
        channels,
        Array.filter(({ id }) => id === A_OPEN),
      ),
    ).toStrictEqual([{ id: A_OPEN, oldestStoredAt: DateTime.formatIso(SEEDED) }]);
  }),
);

it.effect("keeps the deprecated list_channels answering with the same channels", () =>
  Effect.gen(function* deprecated() {
    const { channels } = yield* userToolCaller([registerListChannels])({
      name: "list_channels",
      args: { serverId: GUILD_A },
    }).pipe(
      Effect.map(({ structured }) => Option.getOrUndefined(structured)),
      Effect.flatMap(decodeOldest),
      Effect.orDie,
    );

    expect(
      pipe(
        channels,
        Array.map(({ id }) => id),
      ),
    ).toContain(A_OPEN);
  }),
);
