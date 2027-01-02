import { plover } from "@r_masseater/plover/vite";
import { SERVICE_NAME, SITE_ORIGIN } from "@repo/shared-util-site";
import { defineConfig } from "vite-plus";

import { theme } from "./src/theme.ts";

export default defineConfig({
  plugins: [
    plover({
      name: SERVICE_NAME,
      theme,
      visibility: {
        origin: SITE_ORIGIN,
        image: "/icon-512.png",
        indexed: false,
        routes: [
          "/",
          "/dashboard",
          "/dashboard/:guildId",
          "/sign-in",
          "/mcp/consent",
          "/privacy",
          "/terms",
          "/self-host",
          "/tech",
        ],
      },
      optOut: { login: "better-auth of the web Worker signs people in" },
    }),
  ],
  test: { include: ["src/**/*.test.ts"], fileParallelism: false },
});
