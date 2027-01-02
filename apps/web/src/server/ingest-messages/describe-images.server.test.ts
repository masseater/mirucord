import { it, afterAll, afterEach, beforeAll, beforeEach, expect, vi } from "@effect/vitest";
import { setupNetwork } from "@msw/cloudflare";
import { env } from "cloudflare:workers";
import { ChannelType } from "discord-api-types/v10";
import { Array, DateTime, Effect, Option, pipe, Schema, Layer } from "effect";
import { http, HttpResponse } from "msw";

import { createGuildKey, openGuildKeys, openMessage } from "#/crypto/index.server";
import { atomic, channel, query, guild, ingestConsent, databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore, queryTokens, searchMessages } from "#/guild-message/index.server";

import { ingestChannel } from "./ingest-channel.server.ts";

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.guild-channel */
type GuildChannel = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.search-limit */
const SEARCH_LIMIT = 200;

const candidateIds = ({
  guildId,
  channelId,
  searchKey,
  query: words,
}: GuildChannel & Readonly<{ searchKey: CryptoKey; query: string }>): Effect.Effect<
  readonly string[]
> =>
  Effect.promise(() => guildStore(guildId).publish()).pipe(
    Effect.andThen(queryTokens({ key: searchKey, query: words })),
    Effect.flatMap((tokens) =>
      searchMessages({ guildId, tokens, channelIds: [channelId], offset: 0, limit: SEARCH_LIMIT }),
    ),
    Effect.map(({ entries }) =>
      pipe(
        entries,
        Array.map(({ id }) => id),
      ),
    ),
  );

const describedWithOf = ({
  guildId,
  id,
}: Readonly<{ guildId: string; id: string }>): Effect.Effect<readonly (string | null)[]> =>
  Effect.promise(() => guildStore(guildId).stored([id])).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ describedWith }) => describedWith),
      ),
    ),
  );

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.newest */
const NEWEST = Option.getOrNull(Option.none<string>());

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.read-limit */
const READ_LIMIT = 200;

const sealedIn = ({ guildId, channelId }: GuildChannel): Effect.Effect<readonly string[]> =>
  Effect.promise(() =>
    guildStore(guildId).read(channelId, { before: NEWEST, limit: READ_LIMIT }),
  ).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ sealed }) => sealed),
      ),
    ),
  );

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.text-channel */
const TEXT_CHANNEL = ChannelType.GuildText;

const withDatabase = <Success, Failure, Requirement>(
  effect: Effect.Effect<Success, Failure, Requirement>,
): Effect.Effect<Success, Failure, Exclude<Requirement, Database>> =>
  databaseLayer.pipe(
    Layer.build,
    Effect.flatMap((context) => Effect.provideContext(effect, context)),
    Effect.scoped,
  );

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.default-message */
const DEFAULT_MESSAGE = 0;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.owner */
const OWNER = "901";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.guild */
const GUILD = "800";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-channel */
const PHOTO_CHANNEL = "830";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo */
const PHOTO = "831";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.broken-channel */
const BROKEN_CHANNEL = "850";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.broken */
const BROKEN = "851";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.forbidden */
const FORBIDDEN = 403;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.description */
const DESCRIPTION = "ラーメンの写真";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-url */
const PHOTO_URL = "https://cdn.discordapp.com/attachments/830/1/ramen.jpg";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-size */
const PHOTO_SIZE = 2_000_000;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.large-size */
const LARGE_SIZE = 5_000_000;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.large-channel */
const LARGE_CHANNEL = "840";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.large */
const LARGE = "841";
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.seeded-at */
const SEEDED_AT = DateTime.toDate(DateTime.makeUnsafe("2026-10-01T00:00:00Z"));
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.no-requests */
const NO_REQUESTS = 0;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-byte-length */
const PHOTO_BYTES = 100_000;
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.byte-values */
const BYTE_VALUES = 256;

const photoRequests: URL[] = [];
/** @hime5 web.test.features.ingest-messages.api.describe-images-server.model-images */
const modelImages: string[] = [];

const photoMessage = (id: string, size: number): unknown => ({
  id,
  type: DEFAULT_MESSAGE,
  content: "",
  timestamp: "2026-10-01T00:00:00Z",
  edited_timestamp: Option.getOrNull(Option.none()),
  author: { id: OWNER, username: "someone" },
  attachments: [
    {
      filename: "ramen.jpg",
      url: PHOTO_URL,
      content_type: "image/jpeg",
      size,
    },
  ],
});

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.network */
const network = setupNetwork();

const forbidden = (): Response => HttpResponse.text("forbidden", { status: FORBIDDEN });

const answerWith = (id: string, image: () => Response, size = PHOTO_SIZE): void => {
  network.use(
    http.get("https://discord.com/api/v10/channels/:channelId/messages", () =>
      HttpResponse.json([photoMessage(id, size)]),
    ),
    http.get(PHOTO_URL, ({ request }) => {
      photoRequests.push(new URL(request.url));
      return image();
    }),
  );
};

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-bytes */
const photoBytes = Uint8Array.from({ length: PHOTO_BYTES }, (_value, index) => index % BYTE_VALUES);

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.expected-photo */
const expectedPhoto = `data:image/jpeg;base64,${btoa(
  pipe(
    [...photoBytes],
    Array.map((byte) => String.fromCodePoint(byte)),
    Array.join(""),
  ),
)}`;

const photo = (): Response =>
  HttpResponse.arrayBuffer(photoBytes.buffer, { headers: { "content-type": "image/jpeg" } });

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.seed-guild */
const seedGuild = Effect.gen(function* seed() {
  const wrappedKey = yield* createGuildKey;
  const channelRows = pipe(
    [PHOTO_CHANNEL, LARGE_CHANNEL, BROKEN_CHANNEL],
    Array.map((id) => ({
      id,
      guildId: GUILD,
      name: `channel ${id}`,
      type: TEXT_CHANNEL,
      permissionOverwrites: [],
    })),
  );
  yield* atomic((db) => [
    db
      .insert(guild)
      .values({ id: GUILD, name: "guild", ownerId: OWNER, wrappedKey, joinedAt: SEEDED_AT }),
    db.insert(channel).values(channelRows),
    db.insert(ingestConsent).values({
      guildId: GUILD,
      grantedBy: OWNER,
      grantedAt: SEEDED_AT,
      noticeChannelId: PHOTO_CHANNEL,
    }),
  ]);
});

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.guild-keys */
const guildKeys = query((db) => db.select({ wrappedKey: guild.wrappedKey }).from(guild)).pipe(
  Effect.map(([row]) => Option.fromUndefinedOr(row)),
  Effect.flatMap((row) => Effect.fromOption(row).pipe(Effect.orDie)),
  Effect.flatMap(({ wrappedKey }) => openGuildKeys(wrappedKey)),
);

const photoFoundBy = (text: string): Effect.Effect<readonly string[], never, Database> =>
  guildKeys.pipe(
    Effect.flatMap(({ searchKey }) =>
      candidateIds({ guildId: GUILD, channelId: PHOTO_CHANNEL, searchKey, query: text }),
    ),
  );

/** @hime5 web.test.features.ingest-messages.api.describe-images-server.photo-attachments */
const photoAttachments = Effect.gen(function* opened() {
  const { key } = yield* guildKeys;
  const [sealed = ""] = yield* sealedIn({ guildId: GUILD, channelId: PHOTO_CHANNEL });
  const body = yield* openMessage(sealed, key, {
    guildId: GUILD,
    channelId: PHOTO_CHANNEL,
    messageId: PHOTO,
  });
  return body.attachments;
});

const encodeInputs = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const answerModel = (inputs: unknown): Promise<Record<string, unknown>> =>
  Effect.runPromise(
    encodeInputs(inputs).pipe(
      Effect.map((text) => {
        modelImages.push(text);
        return { choices: [{ message: { content: ` ${DESCRIPTION}\n` } }] };
      }),
      Effect.orDie,
    ),
  );

beforeAll(() => {
  network.enable();
  return Effect.runPromise(seedGuild.pipe(withDatabase));
});

beforeEach(() => {
  photoRequests.length = NO_REQUESTS;
  modelImages.length = NO_REQUESTS;
  vi.spyOn(env.AI, "run").mockImplementation((_model, inputs) => answerModel(inputs));
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});

it.effect("indexes an image-only message by the description of its image", () =>
  Effect.gen(function* described() {
    answerWith(PHOTO, photo);
    yield* ingestChannel({ guildId: GUILD, channelId: PHOTO_CHANNEL });

    expect(pipe(modelImages, Array.join(""))).toContain(expectedPhoto);
    expect(
      pipe(
        photoRequests,
        Array.map(({ pathname }) => pathname),
      ),
    ).toStrictEqual([new URL(PHOTO_URL).pathname]);

    const describedWith = yield* describedWithOf({ guildId: GUILD, id: PHOTO });

    expect(describedWith).toStrictEqual(["@cf/google/gemma-4-26b-a4b-it"]);

    const foundIds = yield* photoFoundBy("ラーメン");

    expect(foundIds).toStrictEqual([PHOTO]);

    const attachments = yield* photoAttachments;

    expect(attachments).toStrictEqual([
      { filename: "ramen.jpg", url: PHOTO_URL, description: DESCRIPTION },
    ]);
  }).pipe(withDatabase),
);

it.effect("marks an image too large to describe as done without fetching it", () =>
  Effect.gen(function* large() {
    answerWith(LARGE, photo, LARGE_SIZE);
    yield* ingestChannel({ guildId: GUILD, channelId: LARGE_CHANNEL });

    expect(photoRequests).toStrictEqual([]);

    const describedWith = yield* describedWithOf({ guildId: GUILD, id: LARGE });

    expect(describedWith).toStrictEqual(["@cf/google/gemma-4-26b-a4b-it"]);
  }).pipe(withDatabase),
);

it.live("leaves a message to be described again when its image cannot be fetched", () =>
  Effect.gen(function* broken() {
    answerWith(BROKEN, forbidden);
    yield* ingestChannel({ guildId: GUILD, channelId: BROKEN_CHANNEL });
    const undescribed = Option.getOrNull(Option.none<string>());
    const describedWith = yield* describedWithOf({ guildId: GUILD, id: BROKEN });

    expect(describedWith).toStrictEqual([undescribed]);
  }).pipe(withDatabase),
);
