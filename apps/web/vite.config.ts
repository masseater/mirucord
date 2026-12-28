import { lockedCache } from "@r_masseater/msch/locked-inputs";
import { alchemyTasks } from "@repo/shared-util-app-name/run-tasks";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import rsc from "@vitejs/plugin-rsc";
import { defineConfig } from "vite-plus";

import { HOME_ASSETS } from "./src/config/index.ts";

export default defineConfig({
  msch: {
    dependencies: {
      "the landing page stays on React until plover can direct its effects": {
        dependencies: [
          "@effect/atom-react",
          "@tanstack/react-*",
          "react",
          "react-dom",
          "tailwind-merge",
          "tailwindcss",
        ],
      },
    },
    devDependencies: {
      "the landing page is built by TanStack Start and Tailwind CSS": {
        dependencies: [
          "@tailwindcss/vite",
          "@tanstack/devtools-vite",
          "@vitejs/plugin-react",
          "@vitejs/plugin-rsc",
        ],
      },
    },
  },
  resolve: { tsconfigPaths: true },
  build: { assetsDir: HOME_ASSETS, assetsInlineLimit: 0 },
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
          `workers-traces --request https://mirucord.masseater.dev/ --expect "GET /" --expect sqlite --wait 300`,
        ],
        cache: false,
      },
      "deploy:ci": {
        command: "alchemy deploy --config alchemy.ci.ts --stage prod --env-file alchemy.ci.env",
        cache: false,
      },
    },
  },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({ rsc: { enabled: true } }),
    rsc(),
    viteReact(),
  ],
});
