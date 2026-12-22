import { setupNetwork } from "@msw/cloudflare";
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { RouteBases } from "discord-api-types/v10";
import { Array, Duration, Option, pipe, String as Str } from "effect";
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

/** @hime5 web.vitest-setup.discord-replies */
const discordReplies = new Map<string, DiscordReply>();

/** @hime5 web.vitest-setup.discord-api-path */
const DISCORD_API_PATH = new URL(RouteBases.api).pathname;

/** @hime5 web.vitest-setup.ok */
const OK = 200;

/** @hime5 web.vitest-setup.not-found */
const NOT_FOUND = 404;

/** @hime5 web.vitest-setup.unknown */
const UNKNOWN = { message: "Unknown" };

/** @hime5 web.vitest-setup.discord-network */
const discordNetwork = setupNetwork();

const routeOf = (url: string): string =>
  pipe(new URL(url).pathname, Str.slice(DISCORD_API_PATH.length));

const storedReply = (url: string): Option.Option<DiscordReply> =>
  Option.fromUndefinedOr(discordReplies.get(routeOf(url)));

const replyOf = (url: string): Response =>
  Option.match(storedReply(url), {
    onNone: () => HttpResponse.json(UNKNOWN, { status: NOT_FOUND }),
    onSome: ({ body, status }) => HttpResponse.json(body, { status }),
  });

const answering = (route: string, reply: DiscordReply): void => {
  if (Array.isReadonlyArrayEmpty(discordNetwork.listHandlers())) {
    discordNetwork.enable();
    discordNetwork.use(http.get(`${RouteBases.api}/*`, ({ request }) => replyOf(request.url)));
  }
  discordReplies.set(route, reply);
};

/** @hime5 web.vitest-setup.discord */
const discord: DiscordDouble = {
  reply: (route, body) => {
    answering(route, { body, status: OK });
  },
  refuse: (route, status) => {
    answering(route, { body: UNKNOWN, status });
  },
};

const isD1Binding = (input: unknown): input is D1Database =>
  typeof input === "object" && input !== null && "prepare" in input && "batch" in input;

const stubMasterKey = (): void => {
  vi.spyOn(env.MASTER_KEY, "get").mockResolvedValue("master-key-for-tests");
};

/** @hime5 web.vitest-setup.alarm-lead */
const ALARM_LEAD_MS = Duration.toMillis("1 hour");

/** @hime5 web.vitest-setup.runtime-now */
const runtimeNow = Date.now.bind(Date);

const aheadOfAlarms = (): number => runtimeNow() + ALARM_LEAD_MS;

const leaveAlarmsToTests = (): void => {
  vi.spyOn(Date, "now").mockImplementation(aheadOfAlarms);
};

beforeAll(() => {
  stubMasterKey();
  leaveAlarmsToTests();
  const binding: unknown = env.DB;
  if (!isD1Binding(binding)) {
    throw new TypeError("DB is not a D1 binding");
  }
  return applyD1Migrations(binding, env.TEST_MIGRATIONS);
});

beforeEach((context) => {
  stubMasterKey();
  leaveAlarmsToTests();
  Object.assign(context, { discord, workersAi: vi.spyOn(env.AI, "run") });
});

afterEach(() => {
  discordReplies.clear();
  vi.restoreAllMocks();
});

afterAll(() => {
  if (!Array.isReadonlyArrayEmpty(discordNetwork.listHandlers())) {
    discordNetwork.disable();
  }
});
