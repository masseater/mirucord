import { fileURLToPath } from "node:url";

import { Service } from "@alchemy.run/cloudflare-runtime/core/bindings";
import { localRuntime, modulesIn, servedWorker } from "@r_masseater/kelvorin/worker";
import { compatibility } from "@r_masseater/plover/stack";
import { SITE_ORIGIN } from "@repo/shared-util-site";
import { Context, Effect, Layer, Path } from "effect";
import type { HttpClient, HttpClientError, HttpClientResponse } from "effect/http";
import { HttpClientRequest } from "effect/http";
import { createBuilder } from "vite-plus";

import { STATE_COOKIE, stubModule } from "./dashboard-stub.fixture.ts";
import type { StubState } from "./dashboard-stub.fixture.ts";

/** @hime5 site.site-under-test.fixture.root */
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** @hime5 site.site-under-test.fixture.web */
const WEB = "web";

/** @hime5 site.site-under-test.fixture.entry */
const ENTRY = "index.js";

/** @hime5 site.site-under-test.fixture.state-migrations */
const STATE_MIGRATIONS = "node_modules/@r_masseater/plover/migrations/state";

/** @hime5 site.site-under-test.fixture.built */
const built = Effect.promise(() =>
  createBuilder({ root: ROOT, mode: "production", logLevel: "silent" }),
).pipe(Effect.flatMap((builder) => Effect.promise(() => builder.buildApp())));

/** @hime5 site.site-under-test.fixture.web-stub */
const webStub = Effect.gen(function* webStub() {
  const content = yield* stubModule;
  return yield* servedWorker({
    name: WEB,
    compatibility: compatibility(),
    modules: [{ name: ENTRY, type: "ESModule", content }],
  });
});

/** @hime5 site.site-under-test.fixture.site */
const site = Effect.gen(function* site() {
  const path = yield* Path.Path;
  const inRoot = (...names: readonly string[]): string => path.join(ROOT, ...names);
  const { client } = yield* servedWorker({
    name: "site",
    compatibility: compatibility(),
    modules: yield* modulesIn(inRoot("dist", "ssr"), ENTRY),
    databases: { PLOVER_STATE: inRoot(STATE_MIGRATIONS) },
    bindings: [Service.local({ binding: "DASHBOARD", scriptName: WEB, entrypoint: "Dashboard" })],
    assets: { directory: inRoot("dist", "client") },
  });
  return client;
});

/** @hime5 site.site-under-test-fixture.site-client */
type SiteClient = HttpClient.HttpClient.With<HttpClientError.HttpClientError>;

/** @hime5 site.site-under-test.fixture.answer */
type Answer = Effect.Effect<
  HttpClientResponse.HttpClientResponse,
  HttpClientError.HttpClientError,
  ServedSite
>;

/** @stability experimental */
export class ServedSite extends Context.Service<ServedSite, SiteClient>()(
  "site/site-under-test.fixture/ServedSite",
) {}

/**
 * @hime5 site.site-under-test.fixture.served-site-layer
 * @stability experimental
 */
export const servedSiteLayer = Layer.effect(
  ServedSite,
  built.pipe(Effect.andThen(webStub), Effect.andThen(site)),
).pipe(Layer.provide(localRuntime), Layer.orDie);

const cookieOf = (state: StubState): string => `${STATE_COOKIE}=${state}`;

/** @stability experimental */
export const visit = ({ at, state }: Readonly<{ at: string; state: StubState }>): Answer =>
  ServedSite.pipe(
    Effect.flatMap((client) =>
      client.get(`${SITE_ORIGIN}${at}`, {
        headers: { accept: "text/html", cookie: cookieOf(state) },
      }),
    ),
  );

/** @hime5 site.site-under-test.fixture.erasure */
const ERASURE = '{"guildId":"700","confirmation":"confirmed"}';

/** @stability experimental */
export const eraseFrom = ({
  origin,
  fetchSite,
}: Readonly<{ origin: string; fetchSite: string }>): Answer =>
  ServedSite.pipe(
    Effect.flatMap((client) =>
      HttpClientRequest.post(`${SITE_ORIGIN}/_api/EraseMessages`).pipe(
        HttpClientRequest.setHeaders({
          cookie: cookieOf("awaiting"),
          origin,
          "sec-fetch-site": fetchSite,
        }),
        HttpClientRequest.bodyText(ERASURE, "application/json"),
        client.execute,
      ),
    ),
  );
