import { fileURLToPath } from "node:url";

import { verifyPloverApp } from "@r_masseater/plover/harness";
import { pipe, Record } from "effect";
import { expect, test } from "vite-plus/test";

import * as services from "#/dashboard-api/index.ts";

import { app } from "./app.ts";

/** @hime5 site.oracle.test.root */
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** @hime5 site.oracle.test.oracle-timeout */
const ORACLE_TIMEOUT = 1_800_000;

/** @hime5 site.oracle.test.known-defects */
const KNOWN_DEFECTS = pipe(
  services,
  Record.map(
    () =>
      "Miniflare runs this Worker alone, so the DASHBOARD entrypoint of the web Worker is absent",
  ),
);

test(
  "every service and every screen passes plover's oracle",
  () =>
    expect(
      verifyPloverApp({ root: ROOT, app, knownDefects: KNOWN_DEFECTS }),
    ).resolves.toBeUndefined(),
  ORACLE_TIMEOUT,
);
