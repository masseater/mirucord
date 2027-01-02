import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { lockedCache } from "@r_masseater/msch/locked-inputs";
import { alchemyTasks } from "@repo/shared-util-app-name/run-tasks";
import { Effect } from "effect";
import { defineConfig, defineProject } from "vite-plus";
import { configDefaults } from "vite-plus/test/config";

/** @hime5 web.vite-config.migrations-dir */
const MIGRATIONS_DIR = `${import.meta.dirname}/drizzle`;

/** @hime5 web.vite-config.read-migrations */
const readMigrations = Effect.promise(() =>
  readD1Migrations({
    migrationsDir: MIGRATIONS_DIR,
    migrationsPattern: `${MIGRATIONS_DIR}/*/migration.sql`,
  }),
);

/** @hime5 web.vite-config.startup-tests */
const STARTUP_TESTS = "src/**/*.startup.test.ts";

/** @hime5 web.vite-config.workers */
const workers = defineProject({
  resolve: { tsconfigPaths: true },
  plugins: [
    cloudflareTest(() =>
      Effect.runPromise(
        readMigrations.pipe(
          Effect.map((migrations) => ({
            main: "./src/server/index.ts",
            miniflare: {
              compatibilityDate: "2026-09-01",
              compatibilityFlags: ["nodejs_compat"],
              modulesRules: [{ type: "Text", include: ["**/*.sql"] }],
              d1Databases: ["DB"],
              r2Buckets: ["SEARCH"],
              queueProducers: { INGEST: { queueName: "ingest" } },
              durableObjects: {
                GUILD_ARCHIVE: { className: "GuildArchive", useSQLite: true },
                REQUEST_COUNTER: { className: "RequestCounter", useSQLite: true },
                NEURON_BUDGET: { className: "NeuronBudget", useSQLite: true },
              },
              ai: { binding: "AI" },
              serviceBindings: { SITE: ({ url }): Response => new Response(new URL(url).pathname) },
              secretsStoreSecrets: { MASTER_KEY: { store_id: "test", secret_name: "master-key" } },
              bindings: {
                DISCORD_BOT_TOKEN: `${btoa("900")}.test.token`,
                DISCORD_CLIENT_ID: "test-client",
                DISCORD_CLIENT_SECRET: "test-client-secret",
                BETTER_AUTH_SECRET: "test-better-auth-secret-at-least-32-chars",
                TEST_MIGRATIONS: migrations,
              },
            },
          })),
        ),
      ),
    ),
  ],
  test: {
    name: "workers",
    exclude: [...configDefaults.exclude, STARTUP_TESTS],
    setupFiles: ["./src/vitest.setup.ts"],
    fsModuleCache: false,
    deps: { optimizer: { ssr: { enabled: true, include: ["discord-api-types/v10"] } } },
  },
});

/** @hime5 web.vite-config.startup */
const startup = defineProject({ test: { name: "startup", include: [STARTUP_TESTS] } });

export default defineConfig({
  test: { projects: [workers, startup] },
  run: {
    tasks: {
      dev: { command: "alchemy dev", cache: false },
      test: { command: "vp test run", cache: lockedCache() },
      "db:generate": {
        command: ["drizzle-kit generate", "drizzle-kit generate --config drizzle.guild.config.ts"],
      },
      "auth:generate": {
        command:
          "auth generate --config auth.config.ts --output src/db/generated/auth.table.ts --yes",
      },
      "db:check": [
        "drizzle-kit check",
        `drizzle-kit generate --explain --output json | grep -q '"status":"no_changes"'`,
        "drizzle-kit check --config drizzle.guild.config.ts",
        `drizzle-kit generate --config drizzle.guild.config.ts --explain --output json | grep -q '"status":"no_changes"'`,
      ],
      ...alchemyTasks(),
      "deploy:production": {
        command: [
          "alchemy deploy --stage prod --yes --no-input",
          `workers-traces --request https://mirucord.masseater.dev/ --expect ReadInvite --expect sqlite --wait 300`,
        ],
        cache: false,
      },
      "deploy:ci": {
        command: "alchemy deploy --config alchemy.ci.ts --stage prod --env-file alchemy.ci.env",
        cache: false,
      },
    },
  },
});
