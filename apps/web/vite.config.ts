import { lockedCache } from "@r_masseater/msch/locked-inputs";
import { alchemyTasks } from "@repo/shared-util-app-name/run-tasks";
import { defineConfig } from "vite-plus";

export default defineConfig({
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
