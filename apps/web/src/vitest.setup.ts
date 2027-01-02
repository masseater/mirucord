import { setupNetwork } from "@msw/cloudflare";
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { RouteBases } from "discord-api-types/v10";
import {
  Array as Arr,
  Duration,
  Effect,
  Option,
  Predicate,
  Schema,
  pipe,
  String as Str,
} from "effect";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vite-plus/test";
import type { MockInstance } from "vite-plus/test";

/** @hime5 web.vitest-setup.discord-double */
type DiscordDouble = Readonly<{
  reply: (route: string, body: JsonBodyType) => void;
  refuse: (route: string, status: number) => void;
}>;

declare module "vite-plus/test" {
  interface TestContext {
    readonly discord: DiscordDouble;
    readonly workersAi: MockInstance<Ai["run"]>;
  }
}

/** @hime5 web.vitest-setup.discord-reply */
type DiscordReply = Readonly<{ body: JsonBodyType; status: number }>;

/** @hime5 web.vitest-setup.discord-api-path */
const DISCORD_API_PATH = new URL(RouteBases.api).pathname;

/** @hime5 web.vitest-setup.ok */
const OK = 200;

/** @hime5 web.vitest-setup.not-found */
const NOT_FOUND = 404;

/** @hime5 web.vitest-setup.unknown */
const UNKNOWN = { message: "Unknown" };

const routeOf = (url: string): string =>
  pipe(new URL(url).pathname, Str.slice(DISCORD_API_PATH.length));

const responseOf: (reply: Option.Option<DiscordReply>) => Response = Option.match({
  onNone: () => HttpResponse.json(UNKNOWN, { status: NOT_FOUND }),
  onSome: ({ body, status }) => HttpResponse.json(body, { status }),
});

/** @hime5 web.vitest-setup.discord-stand-in */
type DiscordStandIn = Readonly<{ double: DiscordDouble; clear: () => void; stop: () => void }>;

const makeDiscord = (): DiscordStandIn => {
  const replies = new Map<string, DiscordReply>();
  const storedReply = (url: string): Option.Option<DiscordReply> =>
    Option.fromUndefinedOr(replies.get(routeOf(url)));
  const network = setupNetwork();
  const isIdle = (): boolean => Arr.isReadonlyArrayEmpty(network.listHandlers());
  const answer = (route: string, reply: DiscordReply): void => {
    if (isIdle()) {
      network.enable();
      const respond = http.get(`${RouteBases.api}/*`, ({ request }) =>
        responseOf(storedReply(request.url)),
      );
      network.use(respond);
    }
    replies.set(route, reply);
  };
  return {
    double: {
      reply: (route, body): void => {
        answer(route, { body, status: OK });
      },
      refuse: (route, status): void => {
        answer(route, { body: UNKNOWN, status });
      },
    },
    clear: (): void => {
      replies.clear();
    },
    stop: (): void => {
      if (!isIdle()) {
        network.disable();
      }
    },
  };
};

/** @hime5 web.vitest-setup.discord */
const discord = makeDiscord();

/** @hime5 web.vitest-setup.alarm-lead */
const ALARM_LEAD_MS = Duration.toMillis("1 hour");

const runtimeNow = Date.now.bind(Date);

const aheadOfAlarms = (): number => runtimeNow() + ALARM_LEAD_MS;

const stubPlatform = (): readonly MockInstance[] => [
  vi.spyOn(env.MASTER_KEY, "get").mockResolvedValue("master-key-for-tests"),
  vi.spyOn(Date, "now").mockImplementation(aheadOfAlarms),
];

/** @hime5 web.vitest-setup.test-database */
const TestDatabase = Schema.declare((input): input is D1Database =>
  Predicate.hasProperty(input, "prepare"),
);

/** @hime5 web.vitest-setup.migrated */
const migrated = Effect.fromOption(Option.liftPredicate(Schema.is(TestDatabase))(env.DB)).pipe(
  Effect.flatMap((database) =>
    Effect.promise(() => applyD1Migrations(database, env.TEST_MIGRATIONS)),
  ),
);

beforeAll(() => {
  stubPlatform();
  return Effect.runPromise(migrated);
});

beforeEach((context) => {
  stubPlatform();
  Object.assign(context, { discord: discord.double, workersAi: vi.spyOn(env.AI, "run") });
});

afterEach(() => {
  discord.clear();
  vi.restoreAllMocks();
});

afterAll(() => {
  discord.stop();
});
