import { plover } from "@r_masseater/plover/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  msch: {
    devDependencies: {
      "plover の oracle は組み上げた Worker を Miniflare で動かし、画面を Playwright で開く": {
        dependencies: ["miniflare", "playwright-core"],
      },
    },
  },
  plugins: [plover()],
  test: { include: ["src/**/*.test.ts"], fileParallelism: false },
});
