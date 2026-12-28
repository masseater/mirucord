import { fileURLToPath } from "node:url";

import { layer as nodeServices } from "@effect/platform-node/NodeServices";
import { compatibility } from "@r_masseater/plover/stack";
import { SITE_ORIGIN } from "@repo/shared-util-site";
import {
  Array as Arr,
  Context,
  Effect,
  FileSystem,
  Layer,
  Path,
  pipe,
  Record as Rec,
  String as Str,
} from "effect";
import type { PlatformError } from "effect";
import { Miniflare } from "miniflare";
import type { Response, WorkerOptions } from "miniflare";
import { createBuilder } from "vite-plus";

import { STATE_COOKIE, stubModule } from "./dashboard-stub.fixture.ts";
import type { StubState } from "./dashboard-stub.fixture.ts";

/** @hime5 site.site-under-test.fixture.root */
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** @hime5 site.site-under-test.fixture.site */
const SITE = "site";

/** @hime5 site.site-under-test.fixture.web */
const WEB = "web";

/** @hime5 site.site-under-test.fixture.state */
const STATE = "PLOVER_STATE";

/** @hime5 site.site-under-test.fixture.entry */
const ENTRY = "index.js";

/** @hime5 site.site-under-test.fixture.state-migration */
const STATE_MIGRATION =
  "node_modules/@r_masseater/plover/migrations/state/0001_state/migration.sql";

const { date: compatibilityDate, flags } = compatibility();

/** @hime5 site.site-under-test-fixture.site-module */
type SiteModule = readonly [string, Readonly<{ type: "esm"; contents: string }>];

/** @hime5 site.site-under-test.fixture.site-files */
const siteFiles = Effect.gen(function* files() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const ssr = path.join(ROOT, "dist", "ssr");
  const names = yield* fs.readDirectory(ssr, { recursive: true });
  const moduleOf = (name: string): Effect.Effect<SiteModule, PlatformError.PlatformError> =>
    fs
      .readFileString(path.join(ssr, name))
      .pipe(Effect.map((contents) => [name, { type: "esm", contents }] as const));
  const scripts = pipe(names, Arr.filter(Str.endsWith(".js")));
  const modules = yield* Effect.forEach(scripts, moduleOf, { concurrency: 1 });
  return { modules: Rec.fromEntries(modules), client: path.join(ROOT, "dist", "client") };
});

/** @hime5 site.site-under-test.fixture.site-worker */
const siteWorker = siteFiles.pipe(
  Effect.map(({ modules, client }): WorkerOptions => ({
    config: {
      name: SITE,
      compatibilityDate,
      compatibilityFlags: [...flags],
      manifest: { mainModule: ENTRY, modules },
      assets: { directory: client, hasUserWorker: true },
      env: {
        ASSETS: { type: "assets" },
        [STATE]: { type: "d1", id: STATE },
        DASHBOARD: { type: "worker", worker: WEB, exportName: "Dashboard" },
      },
    },
  })),
);

/** @hime5 site.site-under-test.fixture.web-worker */
const webWorker = stubModule.pipe(
  Effect.map((contents): WorkerOptions => ({
    config: {
      name: WEB,
      compatibilityDate,
      manifest: { mainModule: ENTRY, modules: { [ENTRY]: { type: "esm", contents } } },
    },
  })),
);

const statementsOf = (sql: string): readonly string[] =>
  pipe(sql, Str.split(";"), Arr.map(Str.trim), Arr.filter(Str.isNonEmpty));

const migrated = (
  miniflare: Miniflare,
): Effect.Effect<void, PlatformError.PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* migrate() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const sql = yield* fs.readFileString(path.join(ROOT, STATE_MIGRATION));
    const database = yield* Effect.promise(() => miniflare.getD1Database(STATE, SITE));
    yield* Effect.forEach(
      statementsOf(sql),
      (statement) => Effect.promise(() => database.prepare(statement).run()),
      { concurrency: 1, discard: true },
    );
  });

/** @hime5 site.site-under-test.fixture.built */
const built = Effect.promise(() =>
  createBuilder({ root: ROOT, mode: "production", logLevel: "silent" }),
).pipe(Effect.flatMap((builder) => Effect.promise(() => builder.buildApp())));

/** @hime5 site.site-under-test.fixture.running */
const running = Effect.acquireRelease(
  Effect.all([siteWorker, webWorker], { concurrency: 1 }).pipe(
    Effect.map((workers) => new Miniflare({ workers })),
  ),
  (miniflare) => Effect.promise(() => miniflare.dispose()),
);

export class ServedSite extends Context.Service<ServedSite, Miniflare>()(
  "site/site-under-test.fixture/ServedSite",
) {}

/** @hime5 site.site-under-test.fixture.served-site-layer */
export const servedSiteLayer = Layer.effect(
  ServedSite,
  built.pipe(Effect.andThen(running), Effect.tap(migrated)),
).pipe(Layer.provide(nodeServices), Layer.orDie);

const cookieOf = (state: StubState): string => `${STATE_COOKIE}=${state}`;

export const visit = ({
  at,
  state,
}: Readonly<{ at: string; state: StubState }>): Effect.Effect<Response, never, ServedSite> =>
  ServedSite.pipe(
    Effect.flatMap((site) =>
      Effect.promise(() =>
        site.dispatchFetch(`${SITE_ORIGIN}${at}`, {
          headers: { accept: "text/html", cookie: cookieOf(state) },
        }),
      ),
    ),
  );

/** @hime5 site.site-under-test.fixture.erasure */
const ERASURE = '{"guildId":"700","confirmation":"confirmed"}';

export const eraseFrom = ({
  origin,
  fetchSite,
}: Readonly<{ origin: string; fetchSite: string }>): Effect.Effect<Response, never, ServedSite> =>
  ServedSite.pipe(
    Effect.flatMap((site) =>
      Effect.promise(() =>
        site.dispatchFetch(`${SITE_ORIGIN}/_api/EraseMessages`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: cookieOf("awaiting"),
            origin,
            "sec-fetch-site": fetchSite,
          },
          body: ERASURE,
        }),
      ),
    ),
  );
